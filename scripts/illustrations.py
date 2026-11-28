"""Render the original fictional profile illustrations. Optional: pip install pymupdf pillow."""
from pathlib import Path
import random
from PIL import Image, ImageChops
import pymupdf

OUT = Path(__file__).resolve().parents[1] / "public" / "profiles"
OUT.mkdir(parents=True, exist_ok=True)
palettes = [
    ("#efb4a2","#f8cf99","#bd5e53","#263d36","#b45e40","#6d352e","#1f302b","#e46a4f"),
    ("#bbd5dc","#f7d593","#418399","#3b4f6a","#aa6444","#663a32","#302e34","#dabb73"),
    ("#dcc8db","#f3c68b","#ad7299","#805644","#b97352","#764635","#372d36","#eed5b3"),
    ("#becba8","#efcf7d","#7a9675","#344e54","#a76b4e","#703f33","#322b28","#e0a861"),
    ("#a8c9bf","#f4d2a2","#6a9f9a","#87433e","#ca8967","#8b5143","#392b2c","#f0c694"),
]
def path(d,fill,stroke="none",width=1):
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{width}" stroke-linejoin="round" stroke-linecap="round"/>'
def circle(x,y,r,c):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"/>'
def render(name,layers):
    svg='<svg xmlns="http://www.w3.org/2000/svg" width="620" height="640" viewBox="0 0 620 640">'+''.join(layers)+'</svg>'
    doc=pymupdf.open(stream=svg.encode(),filetype="svg")
    pix=doc[0].get_pixmap(alpha=False)
    im=Image.frombytes("RGB",(pix.width,pix.height),pix.samples)
    # A light printed-paper texture keeps flat colour areas legible.
    noise=Image.effect_noise(im.size,32).convert("RGB")
    Image.blend(im,ImageChops.multiply(im,noise),0.055).quantize(colors=128).save(OUT / name)
for i in range(30):
    rng=random.Random(97+i)
    bg,sun,hill,shirt,skin,shadow,hair,accent=palettes[i%5]
    layers=[f'<rect width="620" height="640" fill="{bg}"/>',circle(470-i%3*120,155,110,sun)]
    layers.extend([path("M0 348 Q176 209 334 319 T620 252 V640 H0Z",hill),
                   path("M0 432 Q180 295 358 392 T620 330 V640 H0Z",accent)])
    back=[]
    for j in range(5):
        x=14+j*25
        back.append(path(f"M{x} 630 Q{x+65} 474 {x-13} {350+j*8}","none",hill,4))
        for k in range(4):
            y=390+k*38
            back.append(path(f"M{x+12} {y+24} Q{x-24} {y+13} {x-34} {y-18} Q{x+11} {y-7} {x+12} {y+24}Z",hill))
    layers.extend(back)
    layers.append('<g transform="translate(620 0) scale(-1 1)">' if i%4 in (2,3) else '<g>')
    layers.append(path("M188 396 Q144 319 171 224 Q180 154 259 134 Q350 98 389 185 Q421 249 379 353 L401 474 L182 489Z",hair))
    if i%3==0:
        layers.extend([circle(210,175,65,hair),circle(179,207,30,hair)])
    layers.extend([path("M54 640 Q65 493 170 453 L254 412 347 408 414 449 Q528 484 578 640Z",shirt),
                   path("M248 335 Q274 395 242 418 Q233 447 294 472 Q358 455 369 426 Q319 403 348 325Z",skin),
                   path("M259 337 Q293 399 341 395 L348 326Z",shadow),
                   path("M242 418 Q245 454 295 472 L255 512 204 438Z",accent),
                   path("M295 472 L347 504 389 437 360 419 Q350 446 295 472Z",accent),
                   path("M294 472 L317 640","none",accent,3)])
    for k in range(3):
        layers.append(circle(301+k*4,513+42*k,3.5,accent))
    layers.extend([path("M213 245 Q209 157 298 149 Q379 144 392 211 Q394 239 405 263 L419 293 Q422 301 401 306 Q402 339 378 359 Q338 393 289 363 Q251 346 242 304 Q213 301 212 277Z",skin),
                   path("M189 244 Q183 174 243 143 Q300 111 365 145 Q398 159 402 208 Q365 198 341 173 Q324 210 272 222 Q253 230 245 270 L226 279Z",hair),
                   path("M243 264 Q219 239 217 264 Q213 285 234 298 Q244 303 251 295Z",skin),
                   path("M224 267 Q234 261 239 281","none",shadow,3)])
    layers.extend([path("M335 239 Q350 230 366 236","none",hair,5),
                   path("M381 231 Q387 228 392 232","none",hair,4),
                   path("M335 254 Q350 245 365 252 Q351 261 335 254Z","#f6d7b6"),
                   circle(355,252,4,hair),path("M336 253 Q352 245 365 252","none",hair,3),
                   path("M384 247 Q391 240 396 247","none",hair,3),
                   path("M378 257 Q377 276 386 286 L378 290","none",shadow,2.5),
                   path("M369 320 Q383 317 394 315 Q384 328 369 320Z",shadow)])
    if i%2==0:
        layers.append(circle(233,296,6,"#efc368"))
        layers.append(path("M234 300 C216 342 256 345 242 305","none","#eeb95e",4))
    if i%4==1:
        layers.extend([path("M326 246 L370 242 368 264 Q340 282 327 258Z","none",hair,4),
                       path("M371 246 L381 244 M381 242 L406 240 402 258 Q391 267 382 256Z","none",hair,4)])
    layers.append("</g>")
    render(f"{i+1}.png",layers)
render("landscape.png",['<rect width="620" height="640" fill="#e5bccc"/>',circle(455,197,95,"#f7d99e"),path("M0 416 L169 197 238 301 311 201 485 400 620 286 V640 H0Z","#97758c"),path("M0 488 L216 317 357 444 530 296 620 371 V640 H0Z","#676e81"),path("M0 535 Q185 432 319 508 T620 413 V640 H0Z","#52675d"),path("M306 640 Q449 567 349 541 T385 501 Q330 531 397 550 Q472 578 372 640Z","#e6bd99")])
