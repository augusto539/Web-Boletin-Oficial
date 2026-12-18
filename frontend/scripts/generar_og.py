"""Genera las imágenes para compartir (og:image, 1200x630) de los informes.

Salida: frontend/public/og/<slug>.png, más informe.png (genérica de informes)
y sitio.png (resto del sitio). Vite las copia a dist/og/ y seo.ts las usa si
existen. Volver a correrlo al agregar un informe o cambiarle el nombre:

    python3 frontend/scripts/generar_og.py               # todas
    python3 frontend/scripts/generar_og.py indice-mensual  # solo esas

Requiere Pillow y macOS (qlmanage rasteriza el logo SVG de public/brand).
"""
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

AQUI = Path(__file__).resolve().parent
PUBLIC = AQUI.parent / "public"
SALIDA = PUBLIC / "og"
FUENTES = Path("/System/Library/Fonts/Supplemental")
BORDO, CARBON, GRIS = (105, 24, 36), (25, 29, 32), (96, 102, 108)
W, H = 1200, 630

# slug -> (etiqueta, título, bajada). Mismos nombres que los <h1>.
INFORMES = {
    "informe": ("Informes", "Las sociedades de Mendoza, en datos", "Estudios con datos del Boletín Oficial"),
    "sitio": ("INGcome", "Sociedades de Mendoza", "Socios, autoridades y actos publicados en el Boletín Oficial"),
    "departamentos-mas-activos": ("Informe en vivo", "Departamentos más activos en Mendoza", "Sociedades constituidas por departamento"),
    "red-societaria": ("Informe en vivo", "La red societaria de Mendoza", "Quién está conectado con quién"),
    "economia": ("Estudio", "¿La economía crea sociedades?", "Constituciones en Mendoza contra la actividad, el empleo y el salario"),
    "pandemia": ("Estudio", "La pandemia y la creación de sociedades en Mendoza", "Siete semanas sin sociedades nuevas, y lo que vino después"),
    "nicho-cannabis": ("Nicho sectorial", "Cannabis y cáñamo en Mendoza", "Empresas registradas 2017–2026"),
    "nicho-enoturismo": ("Nicho sectorial", "Enoturismo en Mendoza", "Empresas registradas 2017–2026"),
    "nicho-bodegas-boutique": ("Nicho sectorial", "Bodegas boutique en Mendoza", "Empresas registradas 2017–2026"),
    "nicho-energia-renovable": ("Nicho sectorial", "Energía solar y eólica en Mendoza", "Empresas registradas 2017–2026"),
    "nicho-cripto-fintech": ("Nicho sectorial", "Cripto y fintech en Mendoza", "Empresas registradas 2017–2026"),
    "nicho-software": ("Nicho sectorial", "Desarrollo de software en Mendoza", "Sociedades registradas 2017–2026"),
    "nicho-servicios-profesionales": ("Nicho sectorial", "Abogados, contadores y escribanos en Mendoza", "Estudios profesionales 2017–2026"),
    "nicho-arquitectura": ("Nicho sectorial", "Arquitectura en Mendoza", "Estudios constituidos como sociedad"),
    "nicho-cafe": ("Nicho sectorial", "Café de especialidad en Mendoza", "Sociedades registradas 2017–2026"),
    "nicho-cerveza": ("Nicho sectorial", "Cerveza artesanal en Mendoza", "Sociedades registradas 2017–2026"),
    "nicho-reciclaje": ("Nicho sectorial", "Reciclaje y economía circular en Mendoza", "Sociedades registradas 2018–2026"),
    "nicho-fideicomisos": ("Nicho sectorial", "Servicios de fideicomisos en Mendoza", "Sociedades registradas 2017–2026"),
    "nicho-agencias-viajes": ("Nicho sectorial", "Agencias de viajes en Mendoza", "Empresas registradas 2017–2026"),
    "nicho-seguridad-privada": ("Nicho sectorial", "Seguridad privada en Mendoza", "Empresas registradas 2017–2026"),
    "mujeres-fundadoras": ("Estudio", "Las mujeres que fundan empresas en Mendoza", "Quién participa en las sociedades, y en qué rol"),
    "actividades-clae": ("Estudio", "Qué hacen realmente las empresas mendocinas", "Anatomía del nomenclador CLAE"),
    "analisis-redes": ("Estudio", "El mapa oculto de las sociedades mendocinas", "Análisis de redes del registro societario"),
    "indice-mensual": ("Índice mensual", "Sociedades constituidas en Mendoza, mes a mes", "Con archivo de cada edición desde 2017"),
    "directorio": ("Directorio", "Directorio de sociedades de Mendoza", "Por departamento, año, actividad y letra"),
}
for anio in range(2017, 2027):
    INFORMES[f"anuario-{anio}"] = ("Anuario", f"Anuario {anio}", "Sociedades constituidas en Mendoza")


def logo() -> Image.Image:
    with tempfile.TemporaryDirectory() as tmp:
        svg = PUBLIC / "brand" / "horizontal-color.svg"
        subprocess.run(["qlmanage", "-t", "-s", "1400", "-o", tmp, str(svg)], check=True, capture_output=True)
        img = Image.open(Path(tmp) / f"{svg.name}.png").convert("RGB")
    caja = Image.eval(img, lambda v: 255 - v).getbbox()
    img = img.crop(caja)
    alto = 96
    return img.resize((round(img.width * alto / img.height), alto), Image.LANCZOS)


def partir(draw, texto, fuente, ancho):
    lineas, actual = [], ""
    for palabra in texto.split():
        prueba = f"{actual} {palabra}".strip()
        if draw.textlength(prueba, font=fuente) <= ancho:
            actual = prueba
        else:
            lineas.append(actual)
            actual = palabra
    return lineas + [actual]


def tarjeta(etiqueta, titulo, bajada, marca):
    img = Image.new("RGB", (W, H), "white")
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, 24, H], fill=BORDO)
    x, ancho = 90, W - 180
    img.paste(marca, (x, 60))
    f_etq = ImageFont.truetype(str(FUENTES / "Arial Bold.ttf"), 28)
    d.text((x, 210), etiqueta.upper(), font=f_etq, fill=BORDO)
    # Título: el tamaño más grande que entre en 3 líneas.
    for tam in (76, 68, 60, 54, 48):
        f_tit = ImageFont.truetype(str(FUENTES / "Arial Bold.ttf"), tam)
        lineas = partir(d, titulo, f_tit, ancho)
        if len(lineas) <= 3:
            break
    y = 255
    for l in lineas:
        d.text((x, y), l, font=f_tit, fill=CARBON)
        y += round(tam * 1.15)
    f_baj = ImageFont.truetype(str(FUENTES / "Arial.ttf"), 30)
    for l in partir(d, bajada, f_baj, ancho)[:2]:
        d.text((x, y + 14), l, font=f_baj, fill=GRIS)
        y += 40
    f_pie = ImageFont.truetype(str(FUENTES / "Arial.ttf"), 26)
    d.text((x, H - 70), "ingcome.com.ar  ·  Datos del Boletín Oficial de Mendoza", font=f_pie, fill=GRIS)
    return img


if __name__ == "__main__":
    SALIDA.mkdir(parents=True, exist_ok=True)
    marca = logo()
    elegidos = sys.argv[1:] or list(INFORMES)
    for slug in elegidos:
        etq, tit, baj = INFORMES[slug]
        tarjeta(etq, tit, baj, marca).save(SALIDA / f"{slug}.png", optimize=True)
    print(f"{len(elegidos)} imágenes en {SALIDA}")
