# blender -b --factory-startup -P people.py -- <kho Rocketbox> <thư mục ra> <Tên>...
import bpy,sys,glob,os
import numpy as np
from mathutils import Matrix
src,out,*names=sys.argv[sys.argv.index('--')+1:]
FACE=['REye','LEye','MJaw','MBottomLip','MTongue','LMouthBottom','RMouthBottom','RMasseter','LMasseter','MUpperLip','RCaninus','LCaninus','REyeBlinkBottom','LEyeBlinkBottom','RUpperlip','LUpperlip','RMouthCorner','LMouthCorner','RCheek','LCheek','REyeBlinkTop','LEyeBlinkTop','RInnerEyebrow','LInnerEyebrow','MMiddleEyebrow','ROuterEyebrow','LOuterEyebrow','MNose']
def load(p,w,h):
    im=bpy.data.images.load(p); im.colorspace_settings.name='Non-Color'; im.scale(w,h)
    a=np.empty(w*h*4,np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); return a.reshape(h,w,4)
def save(a,p,q):
    h,w,_=a.shape; im=bpy.data.images.new('o',w,h,alpha=True); im.colorspace_settings.name='Non-Color'; im.alpha_mode='CHANNEL_PACKED'
    im.pixels.foreach_set(a.astype(np.float32).ravel()); im.file_format='WEBP'; im.save(filepath=p,quality=q); bpy.data.images.remove(im)
for n in names:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    d=f'{src}/Assets/Avatars/Adults/{n}'
    bpy.ops.import_scene.fbx(filepath=f'{d}/Export/{n}.fbx',use_anim=False)
    arm=next(o for o in bpy.data.objects if o.type=='ARMATURE'); me=next(o for o in bpy.data.objects if o.type=='MESH')
    mw=me.matrix_world.copy(); me.parent=None; me.matrix_world=mw
    for o in list(bpy.data.objects):
        if o.type=='EMPTY': bpy.data.objects.remove(o)
    for o in (arm,me):
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
        bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    me.parent=arm; me.matrix_parent_inverse=Matrix()
    # xương mặt gộp vào đầu
    gi={g.name:g.index for g in me.vertex_groups}; head=gi['Bip01 Head']; drop={gi['Bip01 '+f] for f in FACE if 'Bip01 '+f in gi}
    for v in me.data.vertices:
        s=sum(g.weight for g in v.groups if g.group in drop)
        if s>0: me.vertex_groups[head].add([v.index],s,'ADD')
    for f in FACE:
        g=me.vertex_groups.get('Bip01 '+f)
        if g: me.vertex_groups.remove(g)
    bpy.context.view_layer.objects.active=arm; bpy.ops.object.mode_set(mode='EDIT')
    for f in FACE:
        b=arm.data.edit_bones.get('Bip01 '+f)
        if b: arm.data.edit_bones.remove(b)
    bpy.ops.object.mode_set(mode='OBJECT')
    for b in arm.data.bones: b.name=b.name.replace('Bip01 ','').replace(' ','_')
    # gộp da + quần áo vào một tấm ảnh: nửa trái là thân, nửa phải là đầu
    ms=[m.name for m in me.data.materials]; kind=[next(k for k in('body','head','opacity') if k in m) for m in ms]
    uv=me.data.uv_layers.active.data; lo=[9,9];hi=[-9,-9]
    for p in me.data.polygons:
        k=kind[p.material_index]
        for l in p.loop_indices:
            u=uv[l].uv
            if k!='opacity':
                i=k=='head'; lo[i]=min(lo[i],u.x);hi[i]=max(hi[i],u.x)
                u.x=min(1,max(0,u.x))*0.5*0.998+0.0005+(0.5 if i else 0)
    slot=[1 if k=='opacity' else 0 for k in kind]; idx=[slot[p.material_index] for p in me.data.polygons]
    me.data.materials.clear()
    for m in ['skin']+(['hair'] if 1 in slot else []): me.data.materials.append(bpy.data.materials.new(m))
    me.data.polygons.foreach_set('material_index',idx)
    me.name='body'
    T=glob.glob(f'{d}/Textures/*_body_color.tga')[0][:-len('body_color.tga')]
    for s,big in (('',1024),('-s',512)):
        c=np.concatenate([load(T+'body_color.tga',big,big),load(T+'head_color.tga',big,big)],1); c[...,3]=1; save(c,f'{out}/{n}{s}.webp',82)
        if 1 in slot: save(load(T+'opacity_color.tga',big//2 if s else 512*2,big//2 if s else 512*2),f'{out}/{n}-toc{s}.webp',80)
    nb=load(T+'body_normal.tga',512,512); save(np.concatenate([nb,np.full_like(nb,1)*np.array([.5,.5,1,1],np.float32)],1),f'{out}/{n}-n.webp',85)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=f'{out}/{n}.glb',export_format='GLB',export_materials='EXPORT',export_animations=False,export_skins=True,export_influence_nb=4,export_tangents=False,export_morph=False)
    full=sum(len(p.vertices)-2 for p in me.data.polygons)
    # Bản nhẹ (-x) cho người đứng xa: khoảng 2.200 tam giác, bỏ khớp ngón tay ngón chân, một vật liệu, một ảnh 3 ô (thân, đầu, tóc)
    into={}
    for b in arm.data.bones:
        if 'Finger' in b.name: into[b.name]=b.name[0]+'_Hand'
        elif 'Toe' in b.name: into[b.name]=b.name[0]+'_Foot'
    gi={g.name:g.index for g in me.vertex_groups}
    for v in me.data.vertices:
        for g in [(g.group,g.weight) for g in v.groups]:
            for a,t in into.items():
                if gi.get(a)==g[0]: me.vertex_groups[t].add([v.index],g[1],'ADD')
    for a in into:
        g=me.vertex_groups.get(a)
        if g: me.vertex_groups.remove(g)
    bpy.context.view_layer.objects.active=arm; bpy.ops.object.mode_set(mode='EDIT')
    for a in into: arm.data.edit_bones.remove(arm.data.edit_bones[a])
    bpy.ops.object.mode_set(mode='OBJECT')
    uv=me.data.uv_layers.active.data
    for p in me.data.polygons:
        for l in p.loop_indices:
            u=uv[l].uv
            if p.material_index: u.x=2/3+min(1,max(0,u.x))/3*0.996+0.0006; u.y=min(1,max(0,u.y))
            else: u.x*=2/3
        p.material_index=0
    me.data.materials.clear(); me.data.materials.append(bpy.data.materials.new('nhe'))
    bpy.context.view_layer.objects.active=me
    m=me.modifiers.new('d','DECIMATE'); m.ratio=2200/full
    while me.modifiers[0]!=m: bpy.ops.object.modifier_move_up(modifier='d')
    bpy.ops.object.modifier_apply(modifier='d')
    a=[load(T+'body_color.tga',512,512),load(T+'head_color.tga',512,512)]
    for x in a: x[...,3]=1
    a.append(load(T+'opacity_color.tga',512,512) if 1 in slot else np.ones((512,512,4),np.float32))
    save(np.concatenate(a,1),f'{out}/{n}-x.webp',80)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=f'{out}/{n}-x.glb',export_format='GLB',export_materials='EXPORT',export_animations=False,export_skins=True,export_influence_nb=4,export_tangents=False,export_morph=False)
    print('#',n,'đủ',full,'nhẹ',sum(len(p.vertices)-2 for p in me.data.polygons),'khớp',len(arm.data.bones),'KB',os.path.getsize(f'{out}/{n}-x.glb')//1024,os.path.getsize(f'{out}/{n}-x.webp')//1024)
