# blender -b --factory-startup -P moves.py -- <kho Rocketbox> <thư mục ra>
# Mỗi điệu: góc xoay từng khớp theo khớp cha (số nguyên 16 bit), 20 khung một giây, nối vòng êm.
import bpy,sys,json,math
import numpy as np
from mathutils import Matrix,Quaternion,Vector
src,out=sys.argv[sys.argv.index('--')+1:]
A=src+'/Assets/Animations/'; ST='all_animations_max_motextr_static/'
CL=[('lac-lu',ST+'m_dancing_neutral'),('nhun-nhay',ST+'f_dancing_neutral'),('tinh-cam',ST+'f_dancing_affective'),('sanh-dieu',ST+'f_dancing_cool'),('chat-choi',ST+'m_dancing_cool'),('boc-lua',ST+'f_dancing_aggressive'),('quay',ST+'m_dancing_aggressive'),('tinh-nghich',ST+'f_dancing_silly'),('tau-hai',ST+'m_dancing_silly'),('quyen-ru','all_animations_max_motextr_xyz/m_dancing_sexy')]
FPS=20; K=14
C=Matrix.Rotation(-math.pi/2,4,'X')   # Z lên trời -> Y lên trời
data=[];meta={};bones=None;off=0
def sign(Q):
    for i in range(1,len(Q)):
        f=(Q[i]*Q[i-1]).sum(-1)<0; Q[i][f]*=-1
def put(name,Q,P):
    global off
    n=len(Q); live=[i for i in range(Q.shape[1]) if (1-np.abs((Q[:,i]*Q[:1,i]).sum(-1))).max()>2e-5]
    buf=[np.round(P*8192).astype('<i2').ravel(),np.round(Q[0]*32767).astype('<i2').ravel(),np.round(Q[:,live]*32767).astype('<i2').ravel()]
    b=np.concatenate(buf); meta[name]={'n':n,'live':live,'at':off}; off+=len(b); data.append(b)
    print('#',name,'khung',n,'giây',n/FPS,'khớp động',len(live),'dời',P.min(0).round(2),P.max(0).round(2))
for name,f in CL:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=A+f+'.max.fbx')
    sc=bpy.context.scene; arm=next(o for o in bpy.data.objects if o.type=='ARMATURE')
    face=('Eye','Mouth','Jaw','Lip','lip','Tongue','Masseter','Caninus','Cheek','brow','Nose','Nub')
    B=[b.name for b in arm.data.bones if not any(x in b.name for x in face)]
    if bones is None: bones=B
    assert B==bones,(len(B),len(bones))
    a,b=arm.animation_data.action.frame_range; fps=sc.render.fps/sc.render.fps_base; T=np.arange(a+1,b,fps/FPS)
    Q=np.empty((len(T),len(B),4),np.float32);P=np.empty((len(T),3),np.float32)
    par=[arm.data.bones[x].parent.name if arm.data.bones[x].parent else None for x in B]
    for i,t in enumerate(T):
        sc.frame_set(int(t),subframe=float(t%1)); W=C@arm.matrix_world
        M={x:(W@arm.pose.bones[x].matrix) for x in B}
        for j,x in enumerate(B):
            m=M[x].to_3x3().normalized(); 
            if par[j]: m=M[par[j]].to_3x3().normalized().inverted()@m
            q=m.to_quaternion(); Q[i,j]=(q.x,q.y,q.z,q.w)
        P[i]=M[B[0]].translation
    hip=0.923 if '/f_' in f else 0.895
    P/=hip; P[:,[0,2]]-=(P[:,[0,2]].min(0)+P[:,[0,2]].max(0))/2; sign(Q)
    N=len(T)-K; s=(np.arange(K)/K); s=(s*s*(3-2*s))
    for i in range(K):
        q0,q1=Q[N+i].copy(),Q[i]; q0[(q0*q1).sum(-1)<0]*=-1
        q=q0*(1-s[i])+q1*s[i]; Q[i]=q/np.linalg.norm(q,axis=-1,keepdims=True); P[i]=P[N+i]*(1-s[i])+P[i]*s[i]
    Q=Q[:N];P=P[:N];sign(Q)

    put(name,Q,P)
json.dump({'fps':FPS,'bones':[b.replace('Bip01 ','').replace(' ','_') for b in bones],'par':[bones.index(p) if p else -1 for p in par],'moves':meta},open(out+'/moves.json','w'),separators=(',',':'))
np.concatenate(data).tofile(out+'/moves.bin')
