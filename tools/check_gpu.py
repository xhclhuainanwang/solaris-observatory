"""Offline GLSL ES 3 compilation and pixel sanity test. Linux Mesa EGL, Python 3, Node."""
import ctypes as c,os,subprocess,json
os.environ['EGL_PLATFORM']='surfaceless'
e=c.CDLL('libEGL.so.1')
g=c.CDLL('libGLESv2.so.2')
P,I,F=c.c_void_p,c.c_int,c.c_float
for fun in [e.eglGetDisplay,e.eglCreateContext,e.eglCreatePbufferSurface]:fun.restype=P
d=P(e.eglGetDisplay(0))
assert e.eglInitialize(d,None,None)
cfg=P();n=I()
assert e.eglChooseConfig(d,(I*7)(0x3033,1,0x3040,64,0x3024,8,0x3038),c.byref(cfg),1,c.byref(n)) and n.value
s=P(e.eglCreatePbufferSurface(d,cfg,(I*5)(0x3057,128,0x3056,128,0x3038)))
ctx=P(e.eglCreateContext(d,cfg,None,(I*3)(0x3098,3,0x3038)))
assert e.eglMakeCurrent(d,s,s,ctx)
src=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import * as s from './dist/shaders.js';console.log(JSON.stringify(s))"]))
for v,f in [('pathVertex','mapFragment'),('beltVertex','mapFragment'),('starVertex','starFragment'),('vertex','fragment')]:
 p=g.glCreateProgram()
 for t,key in [(0x8B31,v),(0x8B30,f)]:
  shader=g.glCreateShader(t)
  g.glShaderSource(shader,1,c.byref(c.c_char_p(src[key].encode())),None)
  g.glCompileShader(shader)
  msg=c.create_string_buffer(8192)
  g.glGetShaderiv(shader,0x8B81,c.byref(n))
  g.glGetShaderInfoLog(shader,len(msg),None,msg)
  assert n.value,(key,msg.value)
  g.glAttachShader(p,shader)
 g.glLinkProgram(p)
 g.glGetProgramiv(p,0x8B82,c.byref(n))
 assert n.value
 print(v,f,'linked')
 if f=='mapFragment':
  g.glUseProgram(p)
  g.glViewport(0,0,128,128)
  g.glClear(0x4000)
  for key,vec in dict(eye=(0,0,-2),rightV=(1,0,0),upV=(0,1,0),forwardV=(0,0,1)).items():
   g.glUniform3f(g.glGetUniformLocation(p,key.encode()),*map(F,vec))
  g.glUniform2f(g.glGetUniformLocation(p,b'lens'),F(1),F(1))
  if v=='pathVertex':
   for i,vec in enumerate([(0,0,0),(1,0,0),(0,1,0)]):
    g.glVertexAttrib3f(i,*map(F,vec))
   g.glVertexAttrib4f(3,F(1),F(1),F(1),F(1))
   g.glDrawArraysInstanced(3,0,289,1)
  else:
   g.glVertexAttrib3f(0,F(1),F(0),F(0))
   g.glVertexAttrib2f(1,F(0),F(1))
   g.glUniform1f(g.glGetUniformLocation(p,b'size'),F(3))
   g.glDrawArrays(0,0,1)
  pixels=(c.c_ubyte*(128*128*4))()
  g.glReadPixels(0,0,128,128,0x1908,0x1401,pixels)
  hits=sum(x>0 for x in pixels[::4])
  assert not g.glGetError() and hits>(100 if v=='pathVertex' else 1),(v,hits)
  print(v,hits,'lit pixels')
g.glUseProgram(p)
def u(k):return g.glGetUniformLocation(p,k.encode())
for name,vec in dict(center=(64,64,47),prime=(1,0,0),side=(0,0,1),axis=(0,1,0),light=(0,0,1),base=(.75,.5,.4),bounds=(.2,.55,.92)).items():g.glUniform3f(u(name),*map(F,vec))
g.glUniform1f(u('flatness'),F(.902))
g.glViewport(0,0,128,128)
for kind in [0,1,2,3,4,5]:
 for cut in [0,1]:
  g.glUniform1i(u('kind'),kind);g.glUniform1i(u('cut'),cut)
  g.glDrawArrays(4,0,3)
  buf=(c.c_ubyte*4)()
  g.glReadPixels(64,64,1,1,0x1908,0x1401,buf)
  assert not g.glGetError() and buf[0]>90,(kind,cut,list(buf))
print('12 globe and section draws checked')
