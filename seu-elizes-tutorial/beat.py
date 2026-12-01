import numpy as np, wave
SR=44100; BPM=88; beat=60/BPM; DUR=23.0; N=int(SR*DUR)
L=np.zeros(N); R=np.zeros(N)
rng=np.random.default_rng(7)
def add(sig,t,g=1.0,pan=0.0):
    i=int(t*SR); s=sig[:max(0,N-i)]
    L[i:i+len(s)]+=s*g*(1-pan)/1; R[i:i+len(s)]+=s*g*(1+pan)/1
def env(n,a=0.005,d=0.2):
    t=np.arange(n)/SR; return np.minimum(t/a,1)*np.exp(-t/d)
def kick():
    n=int(.45*SR); t=np.arange(n)/SR; f=45+110*np.exp(-t*30)
    return np.sin(2*np.pi*np.cumsum(f)/SR)*env(n,.001,.18)
def clap():
    n=int(.3*SR); x=rng.standard_normal(n); x=np.diff(x,prepend=0)
    return x*env(n,.001,.07)*0.5
def hat(d=.03):
    n=int(.12*SR); x=np.diff(rng.standard_normal(n),prepend=0); x=np.diff(x,prepend=0)
    return x*env(n,.001,d)*0.12
def bass(f,dur):
    n=int(dur*SR); t=np.arange(n)/SR
    s=np.sin(2*np.pi*f*t)+.25*np.tanh(3*np.sin(2*np.pi*f*t))
    return s*np.minimum(t/.01,1)*np.exp(-t/1.2)*0.5
def pad(freqs,dur):
    n=int(dur*SR); t=np.arange(n)/SR; s=np.zeros(n)
    for f in freqs:
        for det in (-0.004,0,0.004):
            s+=np.sin(2*np.pi*f*(1+det)*t+rng.uniform(0,6))
    e=np.minimum(t/.4,1)*np.minimum((dur-t)/.4,1)
    return s/len(freqs)/3*e*0.22
def keys(f,dur=.5):
    n=int(dur*SR); t=np.arange(n)/SR
    return (np.sin(2*np.pi*f*t)+.3*np.sin(4*np.pi*f*t))*env(n,.003,.25)*0.12
# Am  F  C  G  (bar = 4 beats)
chords=[(220,261.63,329.63),(174.61,220,261.63),(196,261.63,329.63),(196,246.94,293.66)]
roots=[55,43.65,65.41,49]
melody=[[659.25,523.25,440,523.25],[523.25,440,349.23,440],[523.25,392,329.63,392],[493.88,392,293.66,392]]
bar=4*beat; nb=int(DUR/bar)+1
for b in range(nb):
    t0=b*bar; c=b%4
    add(pad(chords[c],bar+.3),t0)
    add(bass(roots[c],bar*.9),t0,0.9)
    for k,f in enumerate(melody[c]): add(keys(f),t0+k*beat+beat/2,1,0.3*(-1)**k)
    if b==0: continue  # intro: no drums first bar
    for k in (0,2.5): add(kick(),t0+k*beat,0.9)
    if b%2: add(kick(),t0+3.25*beat,0.6)
    for k in (1,3): add(clap(),t0+k*beat,0.8)
    for k in range(16):
        g=1.0 if k%2==0 else .6
        add(hat(),t0+k*beat/4,g,0.25)
    if b%4==3:
        for k in range(6): add(hat(.015),t0+3*beat+k*beat/6,.8,-.25)
m=np.stack([L,R],1); m=np.tanh(m*1.2); m/=np.abs(m).max(); m*=0.9
fo=int(2.0*SR); m[-fo:]*=np.linspace(1,0,fo)[:,None]
with wave.open('beat.wav','wb') as w:
    w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((m*32767).astype('<i2').tobytes())
