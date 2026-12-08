import { MAX_BLUR_RADIUS } from './constants.js'
import type { PanelBuffers } from './panels.js'
import type { GlassMaterial } from './params.js'
import {
  backgroundFragment,
  blurFragment,
  glassFragment,
  vertexShader,
} from './shaders.js'

type Target = {
  texture: WebGLTexture
  framebuffer: WebGLFramebuffer
  width: number
  height: number
}

const compileShader = (gl: WebGL2RenderingContext, type: number, source: string, label: string) => {
  const shader = gl.createShader(type)
  if (!shader) {
    throw new Error(`${label}: unable to create shader`)
  }
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) ?? 'compile failed'
    gl.deleteShader(shader)
    throw new Error(`${label}: ${log}`)
  }
  return shader
}

const linkProgram = (gl: WebGL2RenderingContext, label: string, fragment: string) => {
  const program = gl.createProgram()
  if (!program) {
    throw new Error(`${label}: unable to create program`)
  }
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertexShader, `${label} vertex`)
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragment, `${label} fragment`)
  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.linkProgram(program)
  gl.deleteShader(vs)
  gl.deleteShader(fs)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program) ?? 'link failed'
    gl.deleteProgram(program)
    throw new Error(`${label}: ${log}`)
  }
  return program
}

const gaussianWeights = (radius: number): Float32Array => {
  const weights = new Float32Array(MAX_BLUR_RADIUS + 1)
  const clamped = Math.max(1, Math.min(MAX_BLUR_RADIUS, Math.round(radius)))
  const sigma = Math.max(clamped * 0.5, 0.8)
  let sum = 0
  for (let i = 0; i <= clamped; i += 1) {
    const weight = Math.exp(-(i * i) / (2 * sigma * sigma))
    weights[i] = weight
    sum += i === 0 ? weight : weight * 2
  }
  for (let i = 0; i <= clamped; i += 1) {
    const weight = weights[i]
    if (weight !== undefined && sum > 0) {
      weights[i] = weight / sum
    }
  }
  return weights
}

/**
 * WebGL2 multi-pass liquid glass: half-resolution backdrop, separable blur,
 * then a fullscreen pass that refracts that backdrop through superellipse panels.
 */
export class GlassRenderer {
  private readonly gl: WebGL2RenderingContext
  private readonly backgroundProgram: WebGLProgram
  private readonly blurProgram: WebGLProgram
  private readonly glassProgram: WebGLProgram
  private readonly vao: WebGLVertexArrayObject
  private readonly buffer: WebGLBuffer
  private readonly imageTexture: WebGLTexture
  private blurSource: Target | null = null
  private blurTemp: Target | null = null
  private blurred: Target | null = null
  private image: HTMLImageElement | null = null
  private imageWidth = 0
  private imageHeight = 0
  private bgType = 0
  private material: GlassMaterial | null = null
  private weights = gaussianWeights(8)
  private blurRadius = 8
  private bufferWidth = 0
  private bufferHeight = 0
  private halfWidth = 0
  private halfHeight = 0
  private dpr = 1
  private flow = {
    x: 0,
    y: 0,
    radius: 0,
    stretchX: 0,
    stretchY: 0,
    merge: 64,
  }
  private readonly transparent: boolean
  private layer = 0

  constructor(canvas: HTMLCanvasElement, options?: { transparent?: boolean }) {
    this.transparent = options?.transparent === true
    const gl = canvas.getContext('webgl2', {
      alpha: this.transparent,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: !this.transparent,
      powerPreference: 'high-performance',
    })
    if (!gl) {
      throw new Error('WebGL2 unavailable')
    }
    this.gl = gl
    this.backgroundProgram = linkProgram(gl, 'background', backgroundFragment)
    this.blurProgram = linkProgram(gl, 'blur', blurFragment)
    this.glassProgram = linkProgram(gl, 'glass', glassFragment)
    const vao = gl.createVertexArray()
    const buffer = gl.createBuffer()
    const imageTexture = gl.createTexture()
    if (!vao || !buffer || !imageTexture) {
      throw new Error('Failed to allocate glass geometry')
    }
    this.vao = vao
    this.buffer = buffer
    this.imageTexture = imageTexture
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    )
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.bindVertexArray(null)
    gl.bindTexture(gl.TEXTURE_2D, imageTexture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]))
    gl.disable(gl.DEPTH_TEST)
    gl.disable(gl.BLEND)
  }

  setMaterial(material: GlassMaterial) {
    if (this.material?.blurRadius !== material.blurRadius) {
      this.blurRadius = material.blurRadius
      this.weights = gaussianWeights(material.blurRadius)
    }
    this.material = material
  }

  setBackground(mode: 'blank' | 'gradient' | 'image', image: HTMLImageElement | null) {
    if (mode === 'image' && image) {
      this.bgType = 1
    } else if (mode === 'gradient') {
      this.bgType = 2
    } else {
      this.bgType = 0
    }
    if (this.image === image) {
      return
    }
    this.image = image
    if (!image) {
      this.imageWidth = 0
      this.imageHeight = 0
      return
    }
    const gl = this.gl
    gl.bindTexture(gl.TEXTURE_2D, this.imageTexture)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    this.imageWidth = image.naturalWidth || image.width
    this.imageHeight = image.naturalHeight || image.height
  }

  setLayer(layer: 0 | 1) {
    this.layer = layer
  }

  clearTransparent() {
    if (!this.transparent) {
      return
    }
    const gl = this.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, this.bufferWidth, this.bufferHeight)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
  }

  setFlow(flow: {
    x: number
    y: number
    radius: number
    stretchX: number
    stretchY: number
    merge: number
  }) {
    this.flow = flow
  }

  setViewport(cssWidth: number, cssHeight: number, dpr: number) {
    const width = Math.max(1, Math.round(cssWidth * dpr))
    const height = Math.max(1, Math.round(cssHeight * dpr))
    const halfWidth = Math.max(1, Math.round(width / 2))
    const halfHeight = Math.max(1, Math.round(height / 2))
    const canvas = this.gl.canvas
    if (canvas instanceof HTMLCanvasElement) {
      if (canvas.width !== width) {
        canvas.width = width
      }
      if (canvas.height !== height) {
        canvas.height = height
      }
    }
    if (halfWidth !== this.halfWidth || halfHeight !== this.halfHeight) {
      this.blurSource = this.replaceTarget(this.blurSource, halfWidth, halfHeight)
      this.blurTemp = this.replaceTarget(this.blurTemp, halfWidth, halfHeight)
      this.blurred = this.replaceTarget(this.blurred, halfWidth, halfHeight)
      this.halfWidth = halfWidth
      this.halfHeight = halfHeight
    }
    this.bufferWidth = width
    this.bufferHeight = height
    this.dpr = width / Math.max(cssWidth, 1)
  }

  render(timeSeconds: number, panels: PanelBuffers) {
    const material = this.material
    const source = this.blurSource
    const temp = this.blurTemp
    const blurred = this.blurred
    if (!material || !source || !temp || !blurred) {
      return
    }
    const gl = this.gl
    gl.bindVertexArray(this.vao)
    this.drawBackground(source, timeSeconds, material)
    this.drawBlur(temp, source.texture, [0, 1])
    this.drawBlur(blurred, temp.texture, [1, 0])
    this.drawGlass(timeSeconds, material, blurred.texture, panels)
    gl.bindVertexArray(null)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }

  dispose() {
    const gl = this.gl
    this.deleteTarget(this.blurSource)
    this.deleteTarget(this.blurTemp)
    this.deleteTarget(this.blurred)
    this.blurSource = null
    this.blurTemp = null
    this.blurred = null
    gl.deleteTexture(this.imageTexture)
    gl.deleteBuffer(this.buffer)
    gl.deleteVertexArray(this.vao)
    gl.deleteProgram(this.backgroundProgram)
    gl.deleteProgram(this.blurProgram)
    gl.deleteProgram(this.glassProgram)
  }

  private drawBackground(target: Target, timeSeconds: number, material: GlassMaterial) {
    const gl = this.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer)
    gl.viewport(0, 0, target.width, target.height)
    gl.useProgram(this.backgroundProgram)
    this.setCommonBackground(this.backgroundProgram, timeSeconds, material, target.width, target.height)
    gl.drawArrays(gl.TRIANGLES, 0, 6)
  }

  private drawBlur(target: Target, source: WebGLTexture, direction: [number, number]) {
    const gl = this.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer)
    gl.viewport(0, 0, target.width, target.height)
    gl.useProgram(this.blurProgram)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, source)
    this.uniform1i(this.blurProgram, 'u_source', 0)
    this.uniform2f(this.blurProgram, 'u_texel', 1 / target.width, 1 / target.height)
    this.uniform1i(this.blurProgram, 'u_radius', this.blurRadius)
    this.uniform2f(this.blurProgram, 'u_direction', direction[0], direction[1])
    const weights = gl.getUniformLocation(this.blurProgram, 'u_weights[0]')
    if (weights) {
      gl.uniform1fv(weights, this.weights)
    }
    gl.drawArrays(gl.TRIANGLES, 0, 6)
  }

  private drawGlass(
    timeSeconds: number,
    material: GlassMaterial,
    blurred: WebGLTexture,
    panels: PanelBuffers
  ) {
    const gl = this.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, this.bufferWidth, this.bufferHeight)
    if (this.transparent) {
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
    } else {
      gl.disable(gl.BLEND)
    }
    gl.useProgram(this.glassProgram)
    this.setCommonBackground(
      this.glassProgram,
      timeSeconds,
      material,
      this.bufferWidth,
      this.bufferHeight
    )
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, blurred)
    this.uniform1i(this.glassProgram, 'u_blurredBg', 0)
    this.uniform1f(this.glassProgram, 'u_dpr', this.dpr)
    this.uniform1i(this.glassProgram, 'u_count', panels.count)
    const rects = gl.getUniformLocation(this.glassProgram, 'u_rects[0]')
    const extra = gl.getUniformLocation(this.glassProgram, 'u_extras[0]')
    if (rects) {
      gl.uniform4fv(rects, panels.rects)
    }
    if (extra) {
      gl.uniform4fv(extra, panels.extras)
    }
    this.uniform1f(this.glassProgram, 'u_refThickness', material.refThickness)
    this.uniform1f(this.glassProgram, 'u_refDistance', material.refDistance)
    this.uniform1f(this.glassProgram, 'u_refFactor', material.refFactor)
    this.uniform1f(this.glassProgram, 'u_refDispersion', material.refDispersion)
    this.uniform1f(this.glassProgram, 'u_refFresnelRange', material.refFresnelRange)
    this.uniform1f(this.glassProgram, 'u_refFresnelFactor', material.refFresnelFactor)
    this.uniform1f(this.glassProgram, 'u_refFresnelHardness', material.refFresnelHardness)
    this.uniform1f(this.glassProgram, 'u_glareAngle', material.glareAngle)
    this.uniform1f(this.glassProgram, 'u_glareFactor', material.glareFactor)
    this.uniform1f(this.glassProgram, 'u_glareRange', material.glareRange)
    this.uniform1f(this.glassProgram, 'u_glareHardness', material.glareHardness)
    this.uniform1f(this.glassProgram, 'u_glareConvergence', material.glareConvergence)
    this.uniform1f(this.glassProgram, 'u_glareOppositeFactor', material.glareOppositeFactor)
    this.uniform1f(this.glassProgram, 'u_darkEdgeWidth', material.darkEdgeWidth)
    this.uniform1f(this.glassProgram, 'u_darkEdgeFactor', material.darkEdgeFactor)
    this.uniform4f(this.glassProgram, 'u_tint', material.tint[0], material.tint[1], material.tint[2], material.tint[3])
    this.uniform1f(this.glassProgram, 'u_shadow', material.shadow)
    this.uniform1f(this.glassProgram, 'u_scrim', panels.count > 0 ? material.scrim : 0)
    this.uniform2f(this.glassProgram, 'u_cursor', this.flow.x, this.flow.y)
    this.uniform1f(this.glassProgram, 'u_cursorRadius', this.flow.radius)
    this.uniform2f(this.glassProgram, 'u_cursorStretch', this.flow.stretchX, this.flow.stretchY)
    this.uniform1f(this.glassProgram, 'u_merge', this.flow.merge)
    this.uniform1f(this.glassProgram, 'u_layer', this.layer)
    gl.drawArrays(gl.TRIANGLES, 0, 6)
  }

  private setCommonBackground(
    program: WebGLProgram,
    timeSeconds: number,
    material: GlassMaterial,
    width: number,
    height: number
  ) {
    const gl = this.gl
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, this.imageTexture)
    this.uniform1i(program, 'u_image', 1)
    this.uniform2f(program, 'u_resolution', width, height)
    this.uniform1f(program, 'u_time', timeSeconds)
    this.uniform1f(program, 'u_theme', material.theme)
    this.uniform1i(program, 'u_bgType', this.bgType)
    this.uniform2f(program, 'u_imageSize', this.imageWidth, this.imageHeight)
  }

  private replaceTarget(current: Target | null, width: number, height: number): Target {
    this.deleteTarget(current)
    return this.createTarget(width, height)
  }

  private createTarget(width: number, height: number): Target {
    const gl = this.gl
    const texture = gl.createTexture()
    const framebuffer = gl.createFramebuffer()
    if (!texture || !framebuffer) {
      throw new Error('Failed to allocate glass target')
    }
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error('Glass framebuffer is incomplete')
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    return { texture, framebuffer, width, height }
  }

  private deleteTarget(target: Target | null) {
    if (!target) {
      return
    }
    this.gl.deleteFramebuffer(target.framebuffer)
    this.gl.deleteTexture(target.texture)
  }

  private location(program: WebGLProgram, name: string) {
    return this.gl.getUniformLocation(program, name)
  }

  private uniform1f(program: WebGLProgram, name: string, value: number) {
    const loc = this.location(program, name)
    if (loc) {
      this.gl.uniform1f(loc, value)
    }
  }

  private uniform1i(program: WebGLProgram, name: string, value: number) {
    const loc = this.location(program, name)
    if (loc) {
      this.gl.uniform1i(loc, value)
    }
  }

  private uniform2f(program: WebGLProgram, name: string, x: number, y: number) {
    const loc = this.location(program, name)
    if (loc) {
      this.gl.uniform2f(loc, x, y)
    }
  }

  private uniform4f(program: WebGLProgram, name: string, x: number, y: number, z: number, w: number) {
    const loc = this.location(program, name)
    if (loc) {
      this.gl.uniform4f(loc, x, y, z, w)
    }
  }
}
