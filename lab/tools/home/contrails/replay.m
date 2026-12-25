// Replays WebGL2 calls recorded by shot.mjs with the OpenGL of macOS, off screen, and saves the frames as raw RGBA.
// clang -O2 -Wno-deprecated-declarations -framework Foundation -framework OpenGL replay.m -o replay
#import <Foundation/Foundation.h>
#import <OpenGL/OpenGL.h>
#import <OpenGL/gl3.h>
#include <math.h>

static GLuint names[4096]; static GLint locs[4096];
static NSArray *A; static NSData *blob;
static double num(int i) { id v = A[i]; return [v isKindOfClass:NSNumber.class] ? [v doubleValue] : 0; }
static GLuint obj(int i) { id v = A[i]; return [v isKindOfClass:NSDictionary.class] ? names[[v[@"o"] intValue]] : 0; }
static GLint loc(int i) { id v = A[i]; return [v isKindOfClass:NSDictionary.class] ? locs[[v[@"o"] intValue]] : -1; }
static int ident(int i) { return [A[i][@"o"] intValue]; }
static const void *data(int i, NSUInteger *n) {
  id v = A[i]; if (![v isKindOfClass:NSDictionary.class] || !v[@"at"]) { if (n) *n = 0; return NULL; }
  if (n) *n = [v[@"n"] unsignedIntegerValue]; return (const char *)blob.bytes + [v[@"at"] unsignedIntegerValue];
}
static void logOf(GLuint s, BOOL prog) {
  char t[8192] = {0}; GLint ok = 0;
  if (prog) { glGetProgramiv(s, GL_LINK_STATUS, &ok); glGetProgramInfoLog(s, 8191, NULL, t); } else { glGetShaderiv(s, GL_COMPILE_STATUS, &ok); glGetShaderInfoLog(s, 8191, NULL, t); }
  if (!ok || strlen(t)) fprintf(stderr, "%s: %s\n", prog ? "link" : "compile", t);
  if (!ok) exit(2);
}
int main(int argc, char **argv) { @autoreleasepool {
  CGLPixelFormatAttribute at[] = { kCGLPFAOpenGLProfile, (CGLPixelFormatAttribute)kCGLOGLPVersion_GL4_Core, kCGLPFAAccelerated, kCGLPFAAllowOfflineRenderers, (CGLPixelFormatAttribute)0 };
  CGLPixelFormatObj pf; GLint npf; CGLContextObj ctx; CGLChoosePixelFormat(at, &pf, &npf); if (!pf) { fprintf(stderr, "no pixel format\n"); return 3; }
  CGLCreateContext(pf, NULL, &ctx); CGLSetCurrentContext(ctx);
  blob = [NSData dataWithContentsOfFile:@(argv[2])];
  NSArray *cmds = [NSJSONSerialization JSONObjectWithData:[NSData dataWithContentsOfFile:@(argv[1])] options:0 error:nil];
  GLuint screen = 0, col = 0; int W = 0, H = 0;
  for (NSArray *c in cmds) {
    A = c; NSString *f = c[0];
#define IS(x) if ([f isEqualToString:@#x])
    IS(size) { W = num(1); H = num(2); if (!screen) { glGenFramebuffers(1, &screen); glGenTextures(1, &col); }
      GLint was; glGetIntegerv(GL_TEXTURE_BINDING_2D, &was); glBindTexture(GL_TEXTURE_2D, col); glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA8, W, H, 0, GL_RGBA, GL_UNSIGNED_BYTE, NULL); glBindTexture(GL_TEXTURE_2D, was);
      glBindFramebuffer(GL_FRAMEBUFFER, screen); glFramebufferTexture2D(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_TEXTURE_2D, col, 0); }
    else IS(snap) { glBindFramebuffer(GL_FRAMEBUFFER, screen); NSMutableData *d = [NSMutableData dataWithLength:W * H * 4]; glPixelStorei(GL_PACK_ALIGNMENT, 1); glReadPixels(0, 0, W, H, GL_RGBA, GL_UNSIGNED_BYTE, d.mutableBytes); [d writeToFile:c[1] atomically:NO]; }
    else IS(createShader) names[ident(2)] = glCreateShader(num(1));
    else IS(shaderSource) { const char *s = [c[2] UTF8String]; glShaderSource(obj(1), 1, &s, NULL); }
    else IS(compileShader) { glCompileShader(obj(1)); logOf(obj(1), NO); }
    else IS(createProgram) names[ident(1)] = glCreateProgram();
    else IS(attachShader) glAttachShader(obj(1), obj(2));
    else IS(bindAttribLocation) glBindAttribLocation(obj(1), num(2), [c[3] UTF8String]);
    else IS(linkProgram) { glLinkProgram(obj(1)); logOf(obj(1), YES); }
    else IS(useProgram) glUseProgram(obj(1));
    else IS(getUniformLocation) locs[ident(3)] = glGetUniformLocation(obj(1), [c[2] UTF8String]);
    else IS(uniform1f) glUniform1f(loc(1), num(2));
    else IS(uniform2f) glUniform2f(loc(1), num(2), num(3));
    else IS(uniform3f) glUniform3f(loc(1), num(2), num(3), num(4));
    else IS(uniform4f) glUniform4f(loc(1), num(2), num(3), num(4), num(5));
    else IS(uniform1i) glUniform1i(loc(1), num(2));
    else IS(uniform1fv) { NSUInteger n; const void *p = data(2, &n); glUniform1fv(loc(1), (int)n / 4, p); }
    else IS(uniform2fv) { NSUInteger n; const void *p = data(2, &n); glUniform2fv(loc(1), (int)n / 8, p); }
    else IS(uniform3fv) { NSUInteger n; const void *p = data(2, &n); glUniform3fv(loc(1), (int)n / 12, p); }
    else IS(uniform4fv) { NSUInteger n; const void *p = data(2, &n); glUniform4fv(loc(1), (int)n / 16, p); }
    else IS(createBuffer) glGenBuffers(1, &names[ident(1)]);
    else IS(bindBuffer) glBindBuffer(num(1), obj(2));
    else IS(bufferData) { NSUInteger n; const void *p = data(2, &n); if (p) glBufferData(num(1), n, p, num(3)); else glBufferData(num(1), num(2), NULL, num(3)); }
    else IS(bufferSubData) { NSUInteger n; const void *p = data(3, &n); glBufferSubData(num(1), num(2), n, p); }
    else IS(createVertexArray) glGenVertexArrays(1, &names[ident(1)]);
    else IS(bindVertexArray) glBindVertexArray(obj(1));
    else IS(enableVertexAttribArray) glEnableVertexAttribArray(num(1));
    else IS(vertexAttribPointer) glVertexAttribPointer(num(1), num(2), num(3), num(4), num(5), (void *)(size_t)num(6));
    else IS(vertexAttribDivisor) glVertexAttribDivisor(num(1), num(2));
    else IS(createTexture) glGenTextures(1, &names[ident(1)]);
    else IS(activeTexture) glActiveTexture(num(1));
    else IS(bindTexture) glBindTexture(num(1), obj(2));
    else IS(texParameteri) glTexParameteri(num(1), num(2), num(3));
    else IS(pixelStorei) glPixelStorei(num(1), num(2));
    else IS(texImage2D) glTexImage2D(num(1), num(2), num(3), num(4), num(5), num(6), num(7), num(8), data(9, NULL));
    else IS(generateMipmap) glGenerateMipmap(num(1));
    else IS(createFramebuffer) glGenFramebuffers(1, &names[ident(1)]);
    else IS(bindFramebuffer) { GLuint o = obj(2); glBindFramebuffer(num(1), o ? o : screen); }
    else IS(framebufferTexture2D) glFramebufferTexture2D(num(1), num(2), num(3), obj(4), num(5));
    else IS(viewport) glViewport(num(1), num(2), num(3), num(4));
    else IS(scissor) glScissor(num(1), num(2), num(3), num(4));
    else IS(enable) glEnable(num(1));
    else IS(disable) glDisable(num(1));
    else IS(blendFunc) glBlendFunc(num(1), num(2));
    else IS(blendFuncSeparate) glBlendFuncSeparate(num(1), num(2), num(3), num(4));
    else IS(clearColor) glClearColor(num(1), num(2), num(3), num(4));
    else IS(clear) glClear(num(1));
    else IS(drawArrays) glDrawArrays(num(1), num(2), num(3));
    else IS(drawArraysInstanced) glDrawArraysInstanced(num(1), num(2), num(3), num(4));
    else IS(deleteTexture) glDeleteTextures(1, &names[ident(1)]);
    else IS(deleteFramebuffer) glDeleteFramebuffers(1, &names[ident(1)]);
    else IS(deleteShader) glDeleteShader(obj(1));
    else fprintf(stderr, "replay does not know %s\n", f.UTF8String);
    GLenum e = glGetError(); if (e) { fprintf(stderr, "GL error 0x%x after %s\n", e, f.UTF8String); }
  }
  return 0;
} }
