"""Offline reproduction of the lightweight luma reconstruction network.
Run from project root with numpy, scipy and Pillow. No model downloads.
"""
import json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter

rng = np.random.default_rng(6001)
assets = Path("web/games/catch-run/assets")
def samples(file):
    image = np.asarray(Image.open(assets / file).convert('RGB'), dtype=float) @ [.299,.587,.114] / 255
    batches = []
    for scale in [.72, .8, .9]:
        size = np.rint(np.array(image.shape)*scale).astype(int)
        y,x = np.indices(size)
        low = map_coordinates(gaussian_filter(image,.48), [(y+.5)/scale-.5,(x+.5)/scale-.5],order=1,mode='nearest')
        y,x = [rng.integers(4,n-4,30000) for n in image.shape]
        def tap(a,b):
            return map_coordinates(low,[(y+.5)*scale-.5+b,(x+.5)*scale-.5+a],order=1)
        c = tap(0,0)
        l,r,u,d = [tap(*v)-c for v in [(-1,0),(1,0),(0,1),(0,-1)]]
        batches.append(np.stack([l+r,u+d,abs(l-r),abs(u-d),image[y,x]-c],1))
    return np.concatenate(batches)

train = np.concatenate([samples(f) for f in ('cover.webp','building_facade.webp','vehicle-materials-v1.webp')])
test = samples('hassan_tower.webp')
# Enforce rotation symmetry via swap averaging. Subtract the DC response so flat regions stay flat.
W = rng.normal(0,.4,(4,8))
B = rng.normal(.01,.025,8)
V = rng.normal(0,.1,8)
params = [W,B,V]
m = [np.zeros_like(p) for p in params]
v = [np.zeros_like(p) for p in params]
for step in range(1,4001):
    batch = train[rng.integers(len(train),size=512)]
    x,y = batch[:,:4],batch[:,4]
    z = x@W+B
    h = z.clip(0)-B.clip(0)
    g = (h@V-y)/len(x)
    dz = g[:,None]*V*(z>0)
    grads = (x.T@dz,dz.sum(0)-g.sum()*V*(B>0),h.T@g)
    lr = .003 if step < 3200 else .0005
    for i,grad in enumerate(grads):
        m[i] = .9*m[i]+.1*grad
        v[i] = .999*v[i]+.001*grad**2
        params[i] -= lr*m[i]/(np.sqrt(v[i])+1e-8)
def predict(x):
    return ((x@W+B).clip(0)-B.clip(0))@V
x,y = test[:,:4],test[:,4]
corr = ((predict(x)+predict(x[:,[1,0,3,2]]))*.5).clip(-.06,.06)
# The maximum absolute difference of a pair is (abs(sum)+abs(diff))/2.
contrast = np.max((abs(x[:,:2])+x[:,2:])*.5,axis=1)
t = np.clip((contrast-.14)/.34,0,1)
corr *= 1-.65*t*t*(3-2*t)
print('Held-out tower luma RMSE, bilinear and network:',np.mean(y*y)**.5,np.mean((y-corr)**2)**.5)
assert np.mean((y-corr)**2)<np.mean(y*y)
Path('scripts/catch-luma.json').write_text(json.dumps(dict(weights=W.T.round(7).tolist(),bias=B.round(7).tolist(),output=V.round(7).tolist()),indent=2)+'\n')
