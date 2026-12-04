from pathlib import Path
import os
import numpy as np
import plotly.graph_objects as go
import streamlit as st
from core import inventory, load, corners, direction, demo
from anatomy import REGIONS, VESSELS

st.set_page_config(page_title='脑 CT 空间学习器',layout='wide')
st.title('脑 CT · 头颈血管 · 功能学习器')
st.warning('仅供解剖学习：血管与脑区为手绘粗略模型，未分割、未配准到患者，不能用于诊断或定位病灶。平扫不能可靠识别 A1/M1 或颈部血管；实际血管评估需专业人员结合 CTA/MRA 等。')
with st.sidebar:
    st.header('1 · 数据')
    public = os.getenv('BRAIN_CT_PUBLIC_DEMO', '0') == '1'
    if public: st.info('公开演示：仅合成测试体，不接受患者影像。')
    folder = st.text_input('本机 DICOM 文件夹（递归读取）',disabled=public)
    if st.button('加载文件夹',disabled=public):
        try:
            p=Path(folder).expanduser()
            if not p.is_dir(): raise ValueError('文件夹不存在。')
            groups, skipped=inventory([f for f in p.rglob('*') if f.is_file()])
            st.session_state.groups=groups
            st.session_state.pop('data',None)
            st.session_state.skipped=skipped
        except Exception as e: st.error(str(e))
    groups=st.session_state.get('groups',{})
    if groups:
        uid=st.selectbox('选择序列（UID / 图像数）',list(groups),format_func=lambda k:f'{k[-18:]} / {len(groups[k])} 张')
        if st.button('打开所选序列'):
            try:
                st.session_state.data=load(groups[uid]); st.session_state.slice=0
            except Exception as e: st.error(f'读取失败：{e}。压缩解码问题请安装 requirements 或导出未压缩单帧 CT。')
    if 'skipped' in st.session_state: st.caption(f'跳过非单帧 CT 或无法读取文件：{st.session_state.skipped}')
    if st.button('使用合成测试体（非真实 CT）'):
        st.session_state.data=demo(); st.session_state.slice=0
    st.header('2 · 教学模型')
    vessel=st.selectbox('高亮血管段',list(VESSELS))
    region=st.selectbox('高亮脑区',list(REGIONS))
    st.caption('脑区只画选中的粗略体积；两侧结构合并示意。功能不是一脑区对应一种能力。')

data=st.session_state.get('data')
if data is None:
    st.info('先输入本机 DICOM 文件夹，或打开合成测试体。程序无需外部模型下载。')
    st.stop()
for message in data['warnings']: st.warning(message)
n=len(data['volume'])
k=st.slider('轴位切片（由序列法向负端到正端）',0,n-1,key='slice')
left,right=st.columns([1,1])
with left:
    wc=st.number_input('窗位',value=40.,step=5.)
    ww=st.number_input('窗宽',min_value=1.,value=80.,step=10.)
    im=data['volume'][k]
    h,w=im.shape
    fig=go.Figure(go.Heatmap(z=im,colorscale='Gray',zmin=wc-ww/2,zmax=wc+ww/2,showscale=False,hovertemplate='列 %{x} / 行 %{y}<br>值 %{z}<extra></extra>'))
    u,v=data['u'],data['v']
    labels=[(.5,1.06,direction(-v)),(.5,-.08,direction(v)),(-.06,.5,direction(-u)),(1.06,.5,direction(u))]
    for x,y,t in labels: fig.add_annotation(x=x,y=y,xref='paper',yref='paper',text=t,showarrow=False)
    fig.update_layout(height=540,margin=dict(l=50,r=50,t=40,b=50),xaxis=dict(visible=False),yaxis=dict(visible=False,autorange='reversed',scaleanchor='x',scaleratio=float(data['spacing'][0]/data['spacing'][1])) )
    st.plotly_chart(fig,use_container_width=True,config={'scrollZoom':False})
    st.caption('滚动切片：聚焦滑块后用方向键，或拖动滑块。图像保留原始像素方向；R/L=患者右/左，A/P=前/后，S/I=上/下，倾斜时显示组合方向。')
    st.caption(f'切片 {k+1}/{n} · 左上像素 LPS (mm): {np.round(data["positions"][k],1)}')

# Model coordinates are mapped only by a user-defined translation, never automatic registration.
allcorners=np.concatenate([corners(data,0),corners(data,n-1)])
center=allcorners.mean(axis=0)
with st.sidebar:
    st.header('3 · 示意模型摆放')
    st.caption('默认仅按扫描视野中心放置，不代表患者脑中心。可人工移动；切面真实坐标不受影响。颈部超出头部扫描范围时仅供示意。')
    offset=np.array([st.number_input(f'{axis} 模型平移 mm',value=0.,step=5.) for axis in ['L/R','P/A','S/I']])
    alpha=st.slider('模型透明度',.05,.6,.15)
origin=center+offset
scene=go.Figure()
def ellipsoid(c,r,color,opacity,name):
    a,b=np.mgrid[0:2*np.pi:36j,0:np.pi:24j]
    x=c[0]+r[0]*np.cos(a)*np.sin(b); y=c[1]+r[1]*np.sin(a)*np.sin(b); z=c[2]+r[2]*np.cos(b)
    scene.add_trace(go.Surface(x=x,y=y,z=z,colorscale=[[0,color],[1,color]],showscale=False,opacity=opacity,name=name,hovertemplate=name+'<extra></extra>'))
ellipsoid(origin,(75,95,80),'#9aaec7',alpha,'脑外形：粗略示意')
c,r,text=REGIONS[region]
ellipsoid(origin+np.array(c),r,'#ffd166',.4,region+'：示意')
for name,(pts,desc) in VESSELS.items():
    for side in ([1] if name=='BA 基底动脉' else [1,-1]):
        p=np.array(pts,float); p[:,0]*=side; p+=origin
        scene.add_trace(go.Scatter3d(x=p[:,0],y=p[:,1],z=p[:,2],mode='lines',line=dict(color='#ffdf00' if name==vessel else '#e45168',width=9 if name==vessel else 4),name=name+(' 左' if side==1 else ' 右'),hovertemplate=name+'（手绘示意）<extra></extra>',showlegend=False))
p=corners(data,k)
scene.add_trace(go.Mesh3d(x=p[:,0],y=p[:,1],z=p[:,2],i=[0,0],j=[1,2],k=[2,3],color='#35c9ff',opacity=.45,name='实际 DICOM 切面',hovertemplate='实际切面<extra></extra>'))
q=np.vstack([p,p[0]])
scene.add_trace(go.Scatter3d(x=q[:,0],y=q[:,1],z=q[:,2],mode='lines',line=dict(color='cyan',width=4),showlegend=False))
scene.update_layout(height=650,uirevision='preserve-camera',margin=dict(l=0,r=0,t=30,b=0),scene=dict(aspectmode='data',xaxis_title='R ← X → L (mm)',yaxis_title='A ← Y → P (mm)',zaxis_title='I ← Z → S (mm)'))
with right:
    st.plotly_chart(scene,use_container_width=True,key='brain3d')
    st.caption('拖动旋转、滚轮缩放。蓝色面按 DICOM 实际坐标同步；与模型相交不代表真实解剖对应。')
st.subheader(vessel+' · 位置与供血关系')
st.write(VESSELS[vessel][1])
st.subheader(region+' · 主要功能')
st.write(text)
st.caption('功能依赖分布式网络、优势半球与个体差异；不能由单张 CT 或示意区推断具体功能损伤。A1/M1 是血管分段，不等于 ASPECTS 的 M1–M6 皮质评分区。')
with st.expander('全部功能速查与资料来源'):
    st.table([{'脑区':name,'主要功能':item[2]} for name,item in REGIONS.items()])
    st.markdown('资料：[NINDS 脑基础](https://www.ninds.nih.gov/health-information/public-education/brain-basics) · [脑血供](https://www.ncbi.nlm.nih.gov/books/NBK532297/) · [颈动脉](https://www.ncbi.nlm.nih.gov/books/NBK545238/) · [ACA](https://www.ncbi.nlm.nih.gov/books/NBK27396/) · [MCA](https://www.ncbi.nlm.nih.gov/books/NBK27374/)')
