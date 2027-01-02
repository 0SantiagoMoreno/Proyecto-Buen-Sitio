#!/usr/bin/env python3
"""Monitoreo QA (flujos de usuario real) y pruebas defensivas de ciberseguridad para Proyecto Buen Sitio.

Ejecución:
  python3 tests/monitoreo_qa_seguridad.py

Levanta un servidor HTTP local efímero (127.0.0.1:0) sobre el repositorio y valida:
  1. Portada (escritorio + móvil + 6 viewports): imágenes, fuentes, menú, comparador, obras, catálogo,
     modales legales, showroom incrustado, marketplace, contacto (inválido/válido/offline).
  2. Ciberseguridad defensiva: CSP efectiva, localStorage hostil, manipulación de formularios,
     validación de parámetros y postMessage en showroom, compatibilidad file://.
"""
import http.server
import json
import os
import sys
import threading
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, *args):
        pass


def attach_monitors(page, label, errors, local_port=None):
    page.add_init_script(
        """
        window.__CSP_VIOLATIONS__ = [];
        document.addEventListener('securitypolicyviolation', (e) => {
          window.__CSP_VIOLATIONS__.push({
            directive: e.effectiveDirective,
            blockedURI: e.blockedURI,
            sourceFile: e.sourceFile
          });
        });
        """
    )
    page.on("pageerror", lambda e: errors.append(f"[{label}] pageerror: {e}"))
    page.on(
        "console",
        lambda m: errors.append(f"[{label}] console.{m.type}: {m.text}")
        if m.type == "error"
        else None,
    )
    if local_port is not None:
        prefix = f"http://127.0.0.1:{local_port}/"
        page.on(
            "response",
            lambda r: errors.append(f"[{label}] HTTP {r.status}: {r.url}")
            if r.url.startswith(prefix) and r.status >= 400
            else None,
        )


def check_csp_empty(page, label, errors):
    viols = page.evaluate("() => window.__CSP_VIOLATIONS__ || []")
    if viols:
        errors.append(f"[{label}] CSP violations: {viols}")


def run_check(name, fn):
    fn()
    print(f"PASS  {name}")


def main():
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler)
    port = server.server_address[1]
    base_url = f"http://127.0.0.1:{port}"
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()

    errors = []
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True, args=["--no-sandbox"])

            # --------------------------------------------------------------
            # 1. FLUJOS DE USUARIO REAL EN PORTADA (ESCRITORIO)
            # --------------------------------------------------------------
            ctx = browser.new_context(viewport={"width": 1280, "height": 800})
            page = ctx.new_page()
            attach_monitors(page, "desktop", errors, port)
            page.add_init_script(
                """
                window.__OPENED_URLS__ = [];
                window.open = (url, target, features) => {
                  window.__OPENED_URLS__.push({ url, target, features });
                  return null;
                };
                """
            )

            def t_desktop_load():
                page.goto(f"{base_url}/index.html", wait_until="networkidle")
                page.wait_for_timeout(300)
                broken = page.evaluate(
                    """() => [...document.querySelectorAll('img')]
                    .filter(i => {
                      const s = i.getAttribute('src') || '';
                      if (!s || i.loading === 'lazy') return false;
                      return !i.complete || i.naturalWidth === 0;
                    })
                    .map(i => i.getAttribute('src'))"""
                )
                assert not broken, f"Imágenes rotas arriba del pliegue: {broken}"
                # Check all remaining images load after scrolling through page
                page.evaluate("() => window.scrollTo(0, document.body.scrollHeight)")
                page.wait_for_timeout(600)
                page.evaluate("() => window.scrollTo(0, 0)")
                page.wait_for_timeout(200)
                broken_all = page.evaluate(
                    """() => [...document.querySelectorAll('img')]
                    .filter(i => i.getAttribute('src') && i.complete && i.naturalWidth === 0)
                    .map(i => i.getAttribute('src'))"""
                )
                assert not broken_all, f"Imágenes rotas tras scroll: {broken_all}"
                fonts_media = page.evaluate(
                    """() => [...document.querySelectorAll('link[data-async-stylesheet]')]
                    .map(l => l.media)"""
                )
                assert fonts_media and all(m == "all" for m in fonts_media), f"Fonts no activadas: {fonts_media}"
                check_csp_empty(page, "desktop_load", errors)

            run_check("Portada escritorio: carga, imágenes y fuentes sin violaciones CSP", t_desktop_load)

            def t_comparator_and_flagships():
                # 4 cases in comparator
                for case_key in ("cerro", "ruitoque", "torre", "charta"):
                    page.click(f'.case-tab[data-case="{case_key}"]')
                    page.wait_for_timeout(80)
                page.click('[data-render-choice="original"]')
                page.wait_for_timeout(80)
                page.click('[data-render-choice="enhanced"]')
                page.click("#compareViewToggle")
                assert page.evaluate("() => !document.getElementById('caseSideBySide').hidden")
                page.click("#compareViewToggle")
                # Thumbnail swap + lightbox via data-* delegation + Escape focus return
                thumb = page.locator('[data-swap-target="main-ruitoque"]').nth(1)
                expected_src = thumb.get_attribute("data-swap-src")
                thumb.click()
                page.wait_for_timeout(220)
                cur_src = page.locator("#main-ruitoque").get_attribute("src")
                assert cur_src == expected_src, f"Thumbnail swap falló: {cur_src} != {expected_src}"
                lb_trigger = page.locator('[data-lightbox-target="main-ruitoque"]')
                lb_trigger.click()
                assert page.evaluate("() => !document.getElementById('lightbox').classList.contains('hidden')")
                lb_img = page.locator("#lightbox-img").get_attribute("src")
                assert lb_img == expected_src, f"Lightbox no mostró imagen activa: {lb_img}"
                page.keyboard.press("Escape")
                assert page.evaluate("() => document.getElementById('lightbox').classList.contains('hidden')")
                # Hero jump to studio button
                page.click('[data-jump-studio="charta"]')
                page.wait_for_timeout(250)
                assert "CHALET CHARTA" in (page.locator("#showroomEmbedTitle").text_content() or "")
                # Showroom embed iframe loads cleanly
                frame_src = page.locator("#showroomEmbedFrame").get_attribute("src") or ""
                assert "showroom/index.html?project=charta" in frame_src, f"Iframe inesperado: {frame_src}"

            run_check("Portada: comparador, miniaturas, lightbox (data-* + Escape) y showroom embed", t_comparator_and_flagships)

            def t_catalog_and_legal():
                for cat in ("residencial", "religiosa", "industria", "real", "all"):
                    page.click(f'.filter-btn[data-filter="{cat}"]')
                    page.wait_for_timeout(50)
                page.locator('[data-lightbox-src]').first.click()
                assert page.evaluate("() => !document.getElementById('lightbox').classList.contains('hidden')")
                page.click('[data-close-modal="lightbox"]')
                assert page.evaluate("() => document.getElementById('lightbox').classList.contains('hidden')")
                for legal_key, expect_word in (("privacidad", "privacidad"), ("terminos", "Términos")):
                    page.click(f'[data-legal-modal="{legal_key}"]')
                    title = page.locator("#legal-title").text_content() or ""
                    assert expect_word.lower() in title.lower(), f"Modal legal incorrecto: {title}"
                    page.click('[data-close-modal="legal"]')
                    assert page.evaluate("() => document.getElementById('legal-modal').classList.contains('hidden')")

            run_check("Portada: filtros de catálogo y modales legales sin onclick inline", t_catalog_and_legal)

            def t_marketplace_user_flow():
                page.fill("#gxText", "zzzz-inexistente")
                assert "No hay propiedades con esos filtros" in (page.locator("#listingGrid").text_content() or "")
                page.click("#gxClear")
                assert page.locator("#listingGrid article").count() >= 4
                page.click("[data-publish]")
                assert page.evaluate("() => !document.getElementById('publish-modal').classList.contains('hidden')")
                page.fill('#publishForm [name="name"]', "Casa QA Test")
                page.select_option('#publishForm [name="city"]', "Bucaramanga")
                page.fill('#publishForm [name="sector"]', "Cabecera")
                page.fill('#publishForm [name="price"]', "350000000")
                page.fill('#publishForm [name="area"]', "180")
                page.fill('#publishForm [name="description"]', "Propiedad temporal de prueba automatizada.")
                page.click('#publishForm button[type="submit"]')
                page.wait_for_timeout(150)
                assert "Casa QA Test" in (page.locator("#listingGrid").text_content() or "")
                page.locator("#listingGrid article", has_text="Casa QA Test").locator("[data-listing]").click()
                assert page.evaluate("() => !document.getElementById('listing-modal').classList.contains('hidden')")
                # Close via data-close-modal="listing" then reopen and delete
                page.click('[data-close-modal="listing"]')
                assert page.evaluate("() => document.getElementById('listing-modal').classList.contains('hidden')")
                page.locator("#listingGrid article", has_text="Casa QA Test").locator("[data-listing]").click()
                page.click("#delListingBtn")
                page.wait_for_timeout(150)
                assert "Casa QA Test" not in (page.locator("#listingGrid").text_content() or "")

            run_check("Marketplace: filtro, vacío, limpiar, publicar, cerrar modal y eliminar", t_marketplace_user_flow)

            def t_map():
                page.locator("#gxMap").scroll_into_view_if_needed()
                page.wait_for_selector("#gxMap img.leaflet-tile-loaded", timeout=20000)
                page.locator(".gx-marker", has_text="Santander").focus()
                page.keyboard.press("Enter")
                assert page.locator("#gxTitle").text_content() == "Santander"
                page.click("#gxClear")
                check_csp_empty(page, "map", errors)

            run_check("Mapa: Leaflet y teselas permitidos por la CSP y marcador operable con teclado", t_map)

            def t_contact_and_offline():
                # Invalid submit marks aria-invalid and focuses first error
                page.fill("#c-name", "")
                page.fill("#c-email", "correo-malo")
                page.fill("#c-message", "ok")
                page.evaluate("() => document.getElementById('contact-form').setAttribute('novalidate', '')")
                page.click('#contact-form button[type="submit"]')
                assert page.locator("#c-name").get_attribute("aria-invalid") == "true"
                assert page.locator("#c-email").get_attribute("aria-invalid") == "true"
                assert page.locator("#c-message").get_attribute("aria-invalid") == "true"
                assert page.evaluate("() => document.activeElement.id") == "c-name"
                # Valid submit calls window.open with wa.me + noopener,noreferrer
                page.fill("#c-name", "Carlos QA")
                page.fill("#c-email", "carlos@ejemplo.com")
                page.fill("#c-message", "Quiero diseñar una casa campestre en Ruitoque.")
                page.click('#contact-form button[type="submit"]')
                opened = page.evaluate("() => window.__OPENED_URLS__")
                assert len(opened) == 1, f"Se esperaba 1 window.open, hubo {len(opened)}"
                assert opened[0]["url"].startswith("https://wa.me/573103553572?text=")
                assert opened[0]["target"] == "_blank"
                assert "noopener" in opened[0]["features"] and "noreferrer" in opened[0]["features"]
                # Offline check
                page.wait_for_timeout(1300)
                ctx.set_offline(True)
                page.evaluate("() => window.dispatchEvent(new Event('offline'))")
                assert page.evaluate("() => !document.getElementById('offline-banner').hidden")
                page.click('#contact-form button[type="submit"]')
                opened_after = page.evaluate("() => window.__OPENED_URLS__.length")
                assert opened_after == 1, "No debe abrir WhatsApp estando offline"
                ctx.set_offline(False)
                page.evaluate("() => window.dispatchEvent(new Event('online'))")
                assert page.evaluate("() => document.getElementById('offline-banner').hidden")

            run_check("Contacto: validación accesible, foco, noopener/noreferrer y modo offline", t_contact_and_offline)

            def t_security_form_tampering():
                page.evaluate(
                    """() => {
                      const f = document.getElementById('publishForm');
                      f.setAttribute('novalidate', '');
                      const sel = f.querySelector('[name="type"]');
                      const opt = document.createElement('option');
                      opt.value = 'Hack'; opt.textContent = 'Hack';
                      sel.appendChild(opt);
                      sel.value = 'Hack';
                    }"""
                )
                count_before = page.locator("#listingGrid article").count()
                page.click("[data-publish]")
                for bad_price, bad_area in (("-500", "100"), ("999999999999", "100"), ("100000", "0")):
                    page.fill('#publishForm [name="name"]', "Tamper")
                    page.select_option('#publishForm [name="city"]', "Bogotá")
                    page.fill('#publishForm [name="sector"]', "Centro")
                    page.fill('#publishForm [name="price"]', bad_price)
                    page.fill('#publishForm [name="area"]', bad_area)
                    page.click('#publishForm button[type="submit"]')
                    page.wait_for_timeout(50)
                assert page.locator("#listingGrid article").count() == count_before, "Se aceptaron datos manipulados en publishForm"
                page.click('[data-close-modal="publish"]')
                # Contact form tampering: fake select option + 2000-char message
                page.evaluate(
                    """() => {
                      window.__OPENED_URLS__ = [];
                      const sel = document.getElementById('c-profile');
                      const opt = document.createElement('option');
                      opt.value = 'PERFIL_INYECTADO'; opt.textContent = 'Injected';
                      sel.appendChild(opt); sel.value = 'PERFIL_INYECTADO';
                      document.getElementById('c-name').value = 'Ana Prueba';
                      document.getElementById('c-email').value = 'ana@ejemplo.com';
                      document.getElementById('c-message').removeAttribute('maxlength');
                      document.getElementById('c-message').value = 'X'.repeat(2000);
                    }"""
                )
                page.click('#contact-form button[type="submit"]')
                opened = page.evaluate("() => window.__OPENED_URLS__")
                assert len(opened) == 1
                msg_qs = parse_qs(urlsplit(opened[0]["url"]).query).get("text", [""])[0]
                assert "PERFIL_INYECTADO" not in msg_qs, "No filtró opción de perfil manipulada"
                assert "X" * 801 not in msg_qs, "No recortó mensaje > 800 caracteres"
                # Direct openLightbox rejection for unsafe URLs
                page.evaluate(
                    """() => {
                      window.openLightbox('javascript:alert(1)', 'x');
                      window.openLightbox('https://evil.invalid/a.png', 'x');
                      window.openLightbox('../secret.png', 'x');
                      window.openLightbox('data:image/svg+xml,<svg/>', 'x');
                    }"""
                )
                assert page.evaluate("() => document.getElementById('lightbox').classList.contains('hidden')")
                check_csp_empty(page, "security_form_tampering", errors)

            run_check("Seguridad: manipulación de formularios, allowlists, recorte y bloqueo de URLs", t_security_form_tampering)
            ctx.close()

            # --------------------------------------------------------------
            # 2. RESPONSIVE (6 VIEWPORTS) + MENÚ MÓVIL
            # --------------------------------------------------------------
            def t_responsive_and_menu():
                for w, h in ((320, 700), (375, 812), (768, 1024), (812, 375), (1280, 800), (1920, 1080)):
                    vctx = browser.new_context(viewport={"width": w, "height": h})
                    vp = vctx.new_page()
                    attach_monitors(vp, f"vp_{w}x{h}", errors, port)
                    vp.goto(f"{base_url}/index.html", wait_until="domcontentloaded")
                    vp.wait_for_timeout(200)
                    overflow = vp.evaluate("() => document.documentElement.scrollWidth > window.innerWidth + 1")
                    assert not overflow, f"Desbordamiento horizontal en {w}x{h}"
                    if (w, h) == (375, 812):
                        vp.click("#menu-toggle")
                        assert vp.locator("#menu-toggle").get_attribute("aria-expanded") == "true"
                        vp.keyboard.press("Escape")
                        assert vp.locator("#menu-toggle").get_attribute("aria-expanded") == "false"
                    check_csp_empty(vp, f"vp_{w}x{h}", errors)
                    vctx.close()

            run_check("Responsive (6 viewports sin desbordamiento) y menú móvil con Escape", t_responsive_and_menu)

            # --------------------------------------------------------------
            # 3. PRUEBA DEFENSIVA: CSP EFECTIVA (BLOQUEA SCRIPTS/ONCLICK INLINE)
            # --------------------------------------------------------------
            def t_csp_enforcement():
                cctx = browser.new_context(viewport={"width": 1280, "height": 800})
                cp = cctx.new_page()
                # Deliberately trigger CSP violations here; do NOT fail on them
                cp.add_init_script(
                    """
                    window.__CSP_HITS__ = 0;
                    document.addEventListener('securitypolicyviolation', () => { window.__CSP_HITS__++; });
                    """
                )
                cp.goto(f"{base_url}/index.html", wait_until="domcontentloaded")
                cp.evaluate(
                    """() => {
                      const s = document.createElement('script');
                      s.textContent = 'window.__CSP_TEST__ = 1;';
                      document.body.appendChild(s);
                      const b = document.createElement('button');
                      b.id = 'evil-csp-btn';
                      b.setAttribute('onclick', 'window.__CSP_TEST__ = 2;');
                      document.body.appendChild(b);
                      b.click();
                    }"""
                )
                cp.wait_for_timeout(150)
                test_val = cp.evaluate("() => window.__CSP_TEST__")
                hits = cp.evaluate("() => window.__CSP_HITS__")
                assert test_val is None, f"CSP falló: script/handler inline se ejecutó (__CSP_TEST__={test_val})"
                assert hits >= 2, f"Se esperaban >= 2 bloqueos CSP, hubo {hits}"
                cctx.close()

            run_check("Seguridad: CSP bloquea <script> y onclick inline inyectados", t_csp_enforcement)

            # --------------------------------------------------------------
            # 4. PRUEBA DEFENSIVA: localStorage HOSTIL Y CUOTA EN MARKETPLACE
            # --------------------------------------------------------------
            def t_hostile_localstorage():
                hctx = browser.new_context(viewport={"width": 1280, "height": 800})
                hp = hctx.new_page()
                attach_monitors(hp, "hostile_ls", errors, port)
                hostile = [
                    {"id": "bad_null", "name": "Null Loc", "type": "Casa", "location": None, "price": -500, "area": -10, "img": "https://tracker.invalid/p.png"},
                    {"id": "bad_ext", "name": "Huge", "type": "Casa", "location": "X", "price": 1e30, "area": 100, "img": "javascript:alert(1)"},
                    {"id": "bad_type", "name": "Tipo Malo", "type": "Búnker", "location": "X", "price": 100000, "area": 50, "img": "data:image/svg+xml,<svg/>"},
                    {"id": "xss_1", "name": "<img src=x onerror=window.__XSS__=1>", "type": "Casa", "location": "Bucaramanga", "price": 100000, "area": 50, "img": "https://tracker.invalid/x.png"},
                ]
                for i in range(40):
                    hostile.append({"id": f"ok_{i}", "name": f"Prop {i}", "type": "Casa", "location": "Charta", "price": 200000000, "area": 120})
                hp.goto(f"{base_url}/index.html", wait_until="domcontentloaded")
                hp.evaluate("(d) => localStorage.setItem('buensitio-listings', JSON.stringify(d))", hostile)
                hp.reload(wait_until="domcontentloaded")
                hp.wait_for_timeout(300)
                # Filter with text to prove location=null did not survive and cannot crash
                hp.fill("#gxText", "Charta")
                hp.wait_for_timeout(150)
                res = hp.evaluate(
                    """() => {
                      const stored = JSON.parse(localStorage.getItem('buensitio-listings') || '[]');
                      const imgs = [...document.querySelectorAll('#listingGrid img')].map(i => i.getAttribute('src') || '');
                      return {
                        xss: window.__XSS__,
                        storedLen: stored.length,
                        badPrices: stored.filter(x => !(x.price > 0 && x.price <= 50000000000)).length,
                        badTypes: stored.filter(x => !['Casa','Apartamento','Cabaña','Lote','Por construir'].includes(x.type)).length,
                        badImgs: imgs.filter(s => /^(javascript|data|https?:)/i.test(s))
                      };
                    }"""
                )
                assert res["xss"] is None, f"XSS ejecutado: {res}"
                assert res["storedLen"] <= 25, f"Cuota excedida: {res['storedLen']}"
                assert res["badPrices"] == 0, f"Precios inválidos sobrevivieron: {res}"
                assert res["badTypes"] == 0, f"Tipos inválidos sobrevivieron: {res}"
                assert not res["badImgs"], f"Imágenes peligrosas/externas renderizadas: {res['badImgs']}"
                check_csp_empty(hp, "hostile_ls", errors)
                hctx.close()

            run_check("Seguridad: localStorage corrupto/XSS/URLs externas/cuota saneados al iniciar", t_hostile_localstorage)

            # --------------------------------------------------------------
            # 5. SHOWROOM: PARÁMETROS HOSTILES, postMessage, 3D Y DÍA/NOCHE
            # --------------------------------------------------------------
            def t_showroom_security_and_flows():
                sctx = browser.new_context(viewport={"width": 1280, "height": 800})
                sp = sctx.new_page()
                attach_monitors(sp, "showroom", errors, port)
                sp.goto(f"{base_url}/showroom/index.html?project=%3Cscript%3Ealert(1)%3C/script%3E&tab=admin", wait_until="networkidle")
                st = sp.evaluate("() => window.__SHOWROOM_API__.getState()")
                assert st["projectId"] == "cerro", f"Parámetro hostil no cayó a cerro: {st}"
                # Invalid postMessage origin/source must be ignored
                sp.evaluate("() => window.postMessage({ type: 'buensitio:selectProject', project: 'charta' }, window.location.origin)")
                sp.wait_for_timeout(120)
                st2 = sp.evaluate("() => window.__SHOWROOM_API__.getState()")
                assert st2["projectId"] == "cerro", f"postMessage desde misma ventana debió ignorarse: {st2}"
                # User flows: Plan -> BIM -> 3D -> Recorrido -> projects -> Day/Night
                sp.click(".sr-enter-plan")
                sp.wait_for_function("() => !document.querySelector('.sr-plan').hidden")
                if sp.locator(".sr-toggle-bim").is_visible():
                    sp.click(".sr-toggle-bim")
                    sp.wait_for_timeout(120)
                    sp.click(".sr-toggle-bim")
                sp.click('.mode-tab[data-tab="3D"]')
                sp.wait_for_function("() => !document.getElementById('pane3d').hidden && document.querySelector('.sr-3d-loading').hidden && document.getElementById('studioCanvas').width > 0", timeout=20000)
                sp.click('.mode-tab[data-tab="Recorrido"]')
                sp.wait_for_timeout(150)
                for proj in ("charta", "ruitoque", "cerro"):
                    sp.click(f'.proj-btn[data-project="{proj}"]')
                    sp.wait_for_timeout(150)
                sp.click("#btnDayNight")
                assert sp.locator("#btnDayNight").get_attribute("aria-pressed") == "true"
                sp.click("#btnDayNight")
                assert sp.locator("#btnDayNight").get_attribute("aria-pressed") == "false"
                check_csp_empty(sp, "showroom", errors)
                sctx.close()

            run_check("Showroom: parámetros hostiles, postMessage, Planta/BIM/3D y Día/Noche", t_showroom_security_and_flows)

            # --------------------------------------------------------------
            # 6. COMPATIBILIDAD file://
            # --------------------------------------------------------------
            def t_file_protocol():
                fctx = browser.new_context(viewport={"width": 1280, "height": 800})
                fp = fctx.new_page()
                attach_monitors(fp, "file_index", errors)
                fp.goto((ROOT / "index.html").as_uri(), wait_until="load")
                fp.wait_for_timeout(300)
                fp.click('[data-legal-modal="privacidad"]')
                assert fp.evaluate("() => !document.getElementById('legal-modal').classList.contains('hidden')")
                fp.keyboard.press("Escape")
                check_csp_empty(fp, "file_index", errors)

                fp.goto((ROOT / "showroom" / "index.html").as_uri(), wait_until="load")
                fp.wait_for_function("() => document.querySelectorAll('.sr-plan').length === 1")
                fp.click(".sr-enter-plan")
                fp.wait_for_function("() => !document.querySelector('.sr-plan').hidden")
                check_csp_empty(fp, "file_showroom", errors)
                fctx.close()

            run_check("Compatibilidad file:// (portada + showroom sin errores ni violaciones CSP)", t_file_protocol)

            browser.close()
    finally:
        server.shutdown()

    if errors:
        print("\nERRORES DETECTADOS:")
        for e in errors:
            print(" -", e)
        sys.exit(1)

    print("\nOK: Monitoreo QA y pruebas defensivas de ciberseguridad completados sin errores.")


if __name__ == "__main__":
    main()
