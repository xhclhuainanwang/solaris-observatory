"""Prepare SOLARIS raster assets from named public archives.

Run python tools/fetch_maps.py /path/to/download-cache
Requires Python 3, Pillow, NumPy, curl and FFmpeg with an EXR decoder.
The download cache belongs OUTSIDE the published site.
No credentials or API calls. Upstream revisions may change source hashes.
"""
import hashlib
import json
from pathlib import Path
import subprocess as sp
import sys

import numpy as np
from PIL import Image

cache = Path(sys.argv[1]).expanduser() if len(sys.argv) > 1 else Path.home()/'.cache'/'solaris'
output = Path(__file__).resolve().parents[1]/'dist'/'maps'
cache.mkdir(parents=True,exist_ok=True)
output.mkdir(parents=True,exist_ok=True)
catalog = []
nasa_policy='https://www.nasa.gov/nasa-brand-center/images-and-media/'
jpl_policy='https://www.jpl.nasa.gov/jpl-image-use-policy/'
scope='https://www.solarsystemscope.com/textures/'
svs='https://svs.gsfc.nasa.gov/'
asset='https://assets.science.nasa.gov/content/dam/science/psd/'
public='NASA media guidelines • educational use with credits • no endorsement • third party rights reserved'
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def process(name, url, source, credit, kind, version, width, quality=85, license=public, terms=nasa_policy):
    src=cache/url.split('/')[-1]
    if not src.is_file():
        tmp=src.with_suffix('.part')
        sp.run(['curl','--fail','--location','--retry','2','--max-time','240','--output',str(tmp),url],check=True)
        tmp.replace(src)
    dst=output/name
    if name.endswith('_dem.png'):
        original='1440 × 720'
        if name=='moon_dem.png':
            heights=np.array(Image.open(src),dtype=np.float64)*0.5-10000
            datum='1737.4 km sphere'
        else:
            heights=np.fromfile(src,dtype='>i2').reshape(720,1440).astype(np.float64)
            heights=np.roll(heights,720,axis=1)
            datum='GMM3 areoid'
        assert heights.shape==(720,1440) and heights.min()>=-10000 and heights.max()<21875
        values=np.rint(heights/125+80).astype('uint8')
        check=(values.astype(float)-80)*125
        assert np.max(np.abs(heights-check))<=62.5
        Image.fromarray(values).save(dst,optimize=True)
        op=f'4 px/deg, central meridian 0°, east right, north up. Height relative to {datum} = 125 × (R8 − 80) metres. Rounding ≤62.5 m in addition to original DEM errors. Interpolated gaps possible.'
    elif name=='stars.jpg':
        original='4096 × 2048'
        sp.run(['ffmpeg','-y','-v','error','-gamma','2.2','-i',str(src),'-frames:v','1','-q:v','6',str(dst)],check=True)
        op='Linear EXR to display JPEG, gamma 2.2. ICRF/J2000, north up, RA increases left, centre 0 h. Not photometric.'
    else:
        im=Image.open(src)
        original='%d × %d'%im.size
        if name=='ring.png':
            assert im.mode=='RGBA'
            im.resize((4096,8),Image.Resampling.LANCZOS).save(dst,optimize=True)
            op='RGBA strip downsampled, radial texture from inner to outer, illustrative opacity.'
        else:
            if im.format=='JPEG':
                im.draft('RGB',(width,width//2))
            if im.size!=(width,width//2):
                im=im.resize((width,width//2),Image.Resampling.LANCZOS)
            if name=='clouds.jpg':
                im=im.convert('L')
            im.save(dst,quality=quality,optimize=True)
            op=f'Web JPEG quality {quality}, resized as needed, 8 bit per channel. Static visualization only.'
    with Image.open(dst) as check:
        dims='%d × %d'%check.size
        check.verify()
    print(name,dims,dst.stat().st_size,flush=True)
    catalog.append(dict(file=name,url=url,source=source,credit=credit,type=kind,resolution=dims,original=original,
        version=version,license=license,terms=terms,processing=op,sha256=sha(dst),sourceSha256=sha(src),bytes=dst.stat().st_size))

for name,src,width,q,desc in [
    ('earth','8k_earth_daymap',4096,89,'Blue Marble based composite'),
    ('clouds','8k_earth_clouds',2048,83,'Grayscale cloud mask'),
    ('night','2k_earth_nightmap',2048,91,'Night light composite'),
    ('sun','2k_sun',2048,87,'Illustrative solar surface'),
    ('mercury','2k_mercury',2048,86,'Rocky surface'),
    ('venus','2k_venus_atmosphere',2048,90,'Cloud deck'),
    ('venus_surface','2k_venus_surface',2048,86,'Illustrative hidden surface, not optical imagery'),
    ('mars','8k_mars',4096,85,'Rocky surface'),
    ('jupiter','8k_jupiter',4096,90,'Cloud bands'),
    ('saturn','2k_saturn',2048,92,'Cloud deck'),
    ('ring','8k_saturn_ring_alpha',4096,0,'Ring profile'),
    ('uranus','2k_uranus',2048,92,'Cloud deck'),
    ('neptune','2k_neptune',2048,92,'Cloud deck')]:
    ext='.png' if name=='ring' else '.jpg'
    process(name+ext,scope+'download/'+src+ext,scope,'Solar System Scope / INOVE',
        desc+'. Artist enhanced map, may include fictional fill. Not an original NASA observation.',
        'Undated release • '+src,width,q,'CC BY 4.0','https://creativecommons.org/licenses/by/4.0/')

for name,src,desc,v in [
    ('moon.jpg','lroc_color_16bit_srgb_4k.tif','LRO WAC color mosaic, white balance adjusted, inpainted polar gaps','LROC 2025'),
    ('moon_dem.png','ldem_4_uint.tif','LRO LOLA gridded laser altimetry','LOLA 2019')]:
    process(name,svs+'vis/a000000/a004700/a004720/'+src,svs+'4720/',"NASA's Scientific Visualization Studio / Ernie Wright, LRO",desc,'SVS 4720 • '+v,4096,84)

process('mars_dem.png','https://pds-geosciences.wustl.edu/mgs/mgs-m-mola-5-megdr-l3-v1/mgsl_300x/meg004/megt90n000cb.img',
        'https://pds-geosciences.wustl.edu/missions/mgs/megdr.html','NASA PDS / MGS MOLA Team, David E. Smith, GSFC',
        'Laser altimetry, median topography with interpolation','MEGT90N000CB V2.0 • 2003-04-03',1440)
process('stars.jpg',svs+'vis/a000000/a004800/a004851/starmap_2020_4k.exr',svs+'4851/',
        'NASA/Goddard Space Flight Center Scientific Visualization Studio • Ernie Wright • Gaia DR2: ESA/Gaia/DPAC',
        'Hipparcos-2, Tycho-2 and Gaia DR2 stellar catalog reconstruction','SVS 4851 Deep Star Maps 2020',4096)

for i,name in enumerate(['dione','enceladus','iapetus','mimas','rhea','tethys'],18434):
    plural='s' if name in ['iapetus','tethys'] else ''
    process(name+'.jpg',asset+f'photojournal/pia/pia18/pia{i}/PIA{i}.jpg',f'https://science.nasa.gov/resource/color-map{plural}-of-{name}-2014/',
            'NASA/JPL-Caltech/Space Science Institute/Lunar and Planetary Institute • Paul Schenk',
            'Cassini global mosaic with enhanced color including UV and IR',f'PIA{i} • 2014',1536 if name=='enceladus' else 1024,82)
process('pluto.jpg',asset+'solar/2023/09/p/l/pluto_color_mapmosaic.jpg','https://science.nasa.gov/resource/pluto-global-color-map/',
        'NASA/JHUAPL/SwRI','New Horizons Ralph/MVIC flyby mosaic. Black south polar region = missing data.',
        'July 2015 • release 2017-01-20',2048,89)
process('titan.jpg',asset+'photojournal/pia/pia22/pia22770/PIA22770.jpg',
        'https://science.nasa.gov/resource/titan-mosaic-the-surface-under-the-haze/',
        'NASA/JPL-Caltech/Univ. Arizona','Cassini ISS near-IR surface mosaic at 938 nm, grayscale beneath haze.',
        'PIA22770 • 2018',1536,87)
process('charon.jpg',asset+'photojournal/pia/pia19/pia19866/PIA19866.jpg',
        'https://science.nasa.gov/photojournal/global-map-of-plutos-moon-charon/',
        'NASA/Johns Hopkins University Applied Physics Laboratory/Southwest Research Institute',
        'New Horizons LORRI flyby mosaic, variable resolution, black south polar region = missing data.',
        'PIA19866 • 2015',1536,88)
process('bennu.jpg',svs+'vis/a000000/a005000/a005069/Bennu_global_FB34_FB56_ShapeV28_GndControl_MinnaertPhase30_PAN_8bit_print.jpg',svs+'5069/',
        "NASA's Scientific Visualization Studio • NASA/University of Arizona/CSA/York University/MDA",
        'OSIRIS-REx OCAMS PolyCam global panchromatic mosaic, reduced preview. Not a shape model.',
        'SVS 5069 • ShapeV28 PAN v1 • 2019 imaging',1024,88)
for planet,code,suffix,bodies in [
    ('mars','mar','kuu2',['phobos','deimos']),
    ('jupiter','jup','vss2',['io','europa','ganymede','callisto']),
    ('uranus','ura','vuu2',['ariel','umbriel','titania','oberon','miranda']),
    ('neptune','nep','vuu2',['triton'])]:
    for i,name in enumerate(bodies,1):
        base='https://maps.jpl.nasa.gov/tmaps/'
        src=f'{code}{i}{suffix}.tif'
        desc='Viking' if planet=='mars' else 'Voyager'
        if name=='io': desc+=' and Galileo color'
        process(name+'.jpg',base+'pix/'+src,base+planet+'.html',
                'Courtesy NASA/JPL-Caltech, USGS'+(' • David Seal' if name=='io' else ''),
                desc+' mosaic, for visualization only. Blank regions indicate missing coverage.',
                'JPL Solar System Simulator • '+src,1024,84,'JPL Image Use Policy • credit required • no endorsement',jpl_policy)
(output/'credits.json').write_text(json.dumps(catalog,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
