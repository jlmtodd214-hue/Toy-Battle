# facts + which bases are held on this map (own weights for every map, base, side and colour)
import numpy as np,sys,json
out,h,ep,wn,files=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]),sys.argv[5:]
tr,te=[],[]
for f in files:
    d=np.fromfile(f,np.float32).reshape(-1,121);k=int(len(d)*.94);tr.append(d[:k]);te.append(d[k:])
tr=np.concatenate(tr);te=np.concatenate(te);n=93;NB=25;print(tr.shape,te.shape,flush=True)
sg=lambda v:1/(1+np.exp(-np.clip(v,-30,30)));ll=lambda p,z:-np.mean(z*np.log(p+1e-7)+(1-z)*np.log(1-p+1e-7))
def split(d):
    X=np.concatenate([d[:,:93],np.ones((len(d),1),np.float32)],1);nd=d[:,95:120];mp=d[:,81:92].argmax(1);cu=d[:,120].astype(int)
    idx=(mp*2+cu)[:,None]*NB*2+np.arange(NB)[None]*2+(nd<0);return X,idx.astype(np.int32),(nd!=0).astype(np.float32)*.5,(np.abs(nd)-1)/7*(nd!=0)*.5
X,I1,V1,S1=split(tr);XT,IT,VT,ST=split(te);z=te[:,94];Y=.6*tr[:,93]+.4*tr[:,94]
print('search',ll(np.clip(te[:,93],.005,.995),z))
r=np.random.default_rng(1);M=11*2*NB*2
P=[(r.normal(0,.12,(n+1,h))).astype(np.float32),r.normal(0,.2,h+1).astype(np.float32),np.zeros((M,h),np.float32),np.zeros((M,h),np.float32)];P[1][h]=0
import os
LR=float(os.environ.get('LR','.003'))
if os.environ.get('INIT'): # goes on from a network there is
    o=json.load(open(os.environ['INIT']));P[0]=np.array(o['a'],np.float32).reshape(n+1,h);P[1]=np.array(o['b'],np.float32);p0=sg(np.maximum(XT@P[0],0)@P[1][:h]+P[1][h]);print('before',round(float(ll(p0,z)),4),'vs search',round(float(np.mean((p0-te[:,93])**2)),5),flush=True)
m=[np.zeros_like(p) for p in P];v=[np.zeros_like(p) for p in P];t=0;bs=1024;tot=ep*(len(X)//bs)
def fw(x,i,a,s):
    Z=x@P[0]
    if wn: Z=Z+np.einsum('bn,bnh->bh',a,P[2][i])+np.einsum('bn,bnh->bh',s,P[3][i])
    return Z
for e in range(ep):
    J=r.permutation(len(X))
    for k in range(0,len(X)-bs+1,bs):
        b=J[k:k+bs];x=X[b];i=I1[b];a=V1[b];s=S1[b];Z=fw(x,i,a,s);H=np.maximum(Z,0);B=P[1];p=sg(H@B[:h]+B[h]);d=(p-Y[b])/bs;G=(d[:,None]*B[:h])*(Z>0)
        g=[(x.T@G).astype(np.float32),np.concatenate([H.T@d,[d.sum()]]).astype(np.float32)]
        if wn:
            for w in (a,s):
                q=np.zeros((M,h),np.float32);np.add.at(q,i.ravel(),(w[:,:,None]*G[:,None,:]).reshape(-1,h));g.append(q)
        t+=1;lr=LR*(.5+.5*np.cos(np.pi*t/tot))+1e-5
        for j,gg in enumerate(g):
            m[j]=.9*m[j]+.1*gg;v[j]=.999*v[j]+.001*gg*gg;P[j]-=(lr*(m[j]/(1-.9**t)/(np.sqrt(v[j]/(1-.999**t))+1e-8)+(1e-3 if j>1 else 2e-5)*P[j])).astype(np.float32)
    p=np.concatenate([sg(np.maximum(fw(XT[c:c+4096],IT[c:c+4096],VT[c:c+4096],ST[c:c+4096]),0)@P[1][:h]+P[1][h]) for c in range(0,len(XT),4096)]);print(e,'test',round(float(ll(p,z)),4),'vs search',round(float(np.mean((p-te[:,93])**2)),5),flush=True)
R=lambda q:[round(float(y),4) for y in q.ravel()]
json.dump({'h':h,'a':R(P[0]),'b':R(P[1]),**({'n':R(P[2]),'s':R(P[3])} if wn else {})},open(out,'w'))
