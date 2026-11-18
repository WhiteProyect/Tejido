"""Prueba real de los datos rapidos de los municipios contra Wikidata y Open-Meteo (no escribe en la base).

Imprime, por municipio: QID, poblacion con su ano, fundacion, altitud de las dos fuentes (y avisa si difieren
en mas de 50 m), clima y las coordenadas de Wikidata contra el `center` del frontend (avisa si estan a mas de
1 km). Uso: py scripts/verificar_datos_municipios.py
"""
import math
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from backend.service.services import municipality_facts as mf  # noqa: E402

CENTER_RE = re.compile(r"slug: '([a-z]+)',.*?center: \[([-\d.]+), ([-\d.]+)\]", re.S)


def frontend_centers() -> dict:
    text = (ROOT / "frontend" / "src" / "utils" / "municipalities.js").read_text(encoding="utf-8")
    return {slug: (float(lat), float(lng)) for slug, lat, lng in CENTER_RE.findall(text)}


def km(a, b) -> float:
    lat1, lng1, lat2, lng2 = map(math.radians, (*a, *b))
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lng2 - lng1) / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(h))


def main():
    centers = frontend_centers()
    year = mf.last_full_year()
    rows = []
    for slug, qid in mf.WIKIDATA_QIDS.items():
        wiki = mf.fetch_wikidata(slug)
        coords = wiki["coordinates"]
        meteo_alt = mf.fetch_elevation(coords) if coords else None
        climate = mf.fetch_climate(coords, year) if coords else None
        pop = wiki["population"]
        dist = km(centers[slug], (coords["lat"], coords["lng"])) if coords and slug in centers else None
        rows.append((slug, qid, pop, wiki["founded"], wiki["altitude"], meteo_alt, climate, coords, centers.get(slug), dist))

    print(f"{'municipio':<10} {'QID':<9} {'poblacion (ano)':<18} {'fundacion':<12} {'alt. WD':>7} {'alt. OM':>7} {'clima ' + str(year):>11}  coordenadas WD -> center (km)")
    for slug, qid, pop, founded, alt_wd, alt_om, climate, coords, center, dist in rows:
        pop_text = f"{pop['value']:,} ({pop['year'] or 's/f'})".replace(",", ".") if pop else "—"
        print(f"{slug:<10} {qid:<9} {pop_text:<18} {founded['value'] if founded else '—':<12} {alt_wd if alt_wd is not None else '—':>7} "
              f"{alt_om if alt_om is not None else '—':>7} {str(climate['value']) + ' °C' if climate else '—':>11}  "
              f"{coords['lat']:.5f},{coords['lng']:.5f} -> {center[0]:.4f},{center[1]:.4f} ({dist:.2f} km)")
    print()
    for slug, *_rest in rows:
        alt_wd, alt_om, dist = _rest[3], _rest[4], _rest[8]
        if alt_wd is not None and alt_om is not None and abs(alt_wd - alt_om) > 50:
            print(f"ALTITUD: {slug} difiere {abs(alt_wd - alt_om)} m (Wikidata {alt_wd}, Open-Meteo {alt_om})")
        if dist is not None and dist > 1:
            print(f"CENTER: {slug} esta a {dist:.2f} km de las coordenadas de Wikidata")


if __name__ == "__main__":
    main()
