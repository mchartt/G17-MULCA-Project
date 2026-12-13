import glob,json,os,sys
from PIL import Image
from pptx import Presentation
from pptx.util import Emu
os.chdir(os.path.dirname(os.path.abspath(__file__)))
os.makedirs('jpg',exist_ok=True)
for n in sys.argv[1:]:
    Image.open(f'out/s{int(n):02d}.png').convert('RGB').save(f'jpg/s{int(n):02d}.jpg',quality=92)
jp=sorted(glob.glob('jpg/s*.jpg')); notes=json.load(open('notes.json')); assert len(jp)==24==len(notes)
prs=Presentation(); prs.slide_width=Emu(12192000); prs.slide_height=Emu(6858000)
for j,t in zip(jp,notes):
    s=prs.slides.add_slide(prs.slide_layouts[6]); s.shapes.add_picture(j,0,0,prs.slide_width,prs.slide_height); s.notes_slide.notes_text_frame.text=t
D='../'
prs.save(D+'Cadence_G17_Final_Presentation.pptx')
ims=[Image.open(j) for j in jp]; ims[0].save(D+'Cadence_G17_Final_Presentation.pdf',save_all=True,append_images=ims[1:],resolution=288)
print('built')
