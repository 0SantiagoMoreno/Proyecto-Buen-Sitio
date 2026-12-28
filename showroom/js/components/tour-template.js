/* Buen Sitio — estructura DOM del recorrido */
(function (BS) {
  'use strict';
  // Para todo dato que se inserte con innerHTML
  const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  BS.esc = value => String(value).replace(/[&<>"']/g, c => ENTITIES[c]);
  const OPENING_HTML = `
        <!-- 1. OPENING EXTERIOR -->
        <section class="sr-layer sr-opening" aria-label="Apertura del showroom">
          <img class="sr-opening-img" alt="" width="1280" height="720" fetchpriority="high" decoding="async" />
          <img class="sr-night-overlay sr-opening-night" alt="" aria-hidden="true" decoding="async" />
          <div class="sr-opening-scrim"></div>
          <div class="sr-opening-content">
            <span class="sr-eyebrow"></span>
            <h2 class="sr-opening-title"></h2>
            <p class="sr-opening-caption"></p>
            <div class="sr-opening-actions">
              <button type="button" class="sr-btn-primary sr-enter-plan">Explorar espacios</button>
              <button type="button" class="sr-btn-ghost sr-enter-direct">Entrar directo</button>
            </div>
          </div>
        </section>`;
  const REST_HTML = `
        <!-- 2. INTERACTIVE ARCHITECTURAL PLAN -->
        <section class="sr-layer sr-plan" aria-label="Planta interactiva" hidden>
          <div class="sr-plan-stage">
            <img class="sr-plan-img" alt="Planta aérea del proyecto" width="1280" height="720" decoding="async" />
            <img class="sr-night-overlay sr-plan-night" alt="" aria-hidden="true" decoding="async" />
            <div class="sr-plan-zones"></div>
          </div>

          <div class="sr-plan-top">
            <button type="button" class="sr-pill-btn sr-back-opening" aria-label="Volver a la portada">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
              <span>Portada</span>
            </button>
            <button type="button" class="sr-pill-btn sr-toggle-bim" aria-pressed="false">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 2L3 7l9 5 9-5-9-5z"/><path d="M3 17l9 5 9-5M3 12l9 5 9-5"/></svg>
              <span class="sr-bim-label">Capa BIM</span>
            </button>
          </div>

          <div class="sr-plan-hint">Toca una zona para ver el espacio</div>

          <!-- Minimal translucent floating card (Desktop) / Compact bottom card (Mobile) -->
          <div class="sr-zone-card" hidden>
            <button type="button" class="sr-zone-close" aria-label="Cerrar ficha">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
            </button>
            <div class="sr-zone-body">
              <img class="sr-zone-thumb" alt="" loading="lazy" decoding="async" />
              <div class="sr-zone-meta">
                <div class="sr-zone-badges"></div>
                <h3 class="sr-zone-title"></h3>
                <p class="sr-zone-desc"></p>
              </div>
            </div>
            <button type="button" class="sr-btn-primary sr-zone-enter">Entrar al espacio</button>
          </div>
          <div class="sr-bim-note" hidden></div>
        </section>

        <!-- 3. IMMERSIVE SPACE VIEWER (panorama360 + flat_linked) -->
        <section class="sr-layer sr-scene" aria-label="Recorrido del espacio" hidden>
          <!-- Dual image layers for serene crossfade in flat_linked mode -->
          <div class="sr-flat-stage">
            <img class="sr-flat-img sr-flat-a" alt="" draggable="false" />
            <img class="sr-flat-img sr-flat-b" alt="" draggable="false" />
            <img class="sr-night-overlay sr-flat-night" alt="" aria-hidden="true" draggable="false" />
          </div>

          <!-- Dedicated WebGL canvas container for real 2:1 panorama360 scenes -->
          <canvas class="sr-pano-canvas" hidden></canvas>

          <!-- Progressive preview while decoding 360° panorama -->
          <div class="sr-loading-overlay" hidden aria-live="polite">
            <img class="sr-loading-preview" alt="" aria-hidden="true" decoding="async" />
            <div class="sr-loading-content">
              <span>Cargando escena 360°…</span>
              <div class="sr-loading-track" aria-hidden="true"><span class="sr-loading-bar"></span></div>
            </div>
          </div>

          <!-- Error + retry overlay when a scene fails to load -->
          <div class="sr-error-overlay" role="alert" hidden>
            <p class="sr-error-msg">No se pudo cargar esta escena. Revisa tu conexión e intenta nuevamente.</p>
            <button type="button" class="sr-btn-primary sr-retry-scene">Reintentar</button>
          </div>

          <!-- Unified hotspots layer above both flat_linked and WebGL panorama360 -->
          <div class="sr-hotspots"></div>
          <div class="sr-swipe-hint" hidden>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M9 8l-4 4 4 4"/><path d="M15 8l4 4-4 4"/></svg>
            <span>Desliza para explorar 360°</span>
          </div>
          <div class="sr-toast" role="status" aria-live="polite" hidden></div>

          <!-- Subtle top HUD: mobile shows ← Planta + title; desktop moves them solely to bottom bar (zero duplication) -->
          <div class="sr-hud-top sr-hud">
            <div class="sr-hud-top-left sr-mobile-only">
              <button type="button" class="sr-pill-btn sr-to-plan" aria-label="Volver a la planta">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
                <span>Planta</span>
              </button>
              <span class="sr-scene-title"></span>
            </div>

            <div class="sr-hud-top-right sr-desktop-only" style="margin-left:auto;">
              <button type="button" class="sr-pill-btn sr-toggle-mini" aria-pressed="false">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3V6z"/><path d="M9 3v15M15 6v15"/></svg>
                <span>Miniplano</span>
              </button>
            </div>
          </div>

          <!-- Discreet translucent honesty badges -->
          <div class="sr-badges sr-hud"></div>

          <!-- Desktop collapsible miniplan -->
          <div class="sr-miniplan sr-desktop-only" hidden>
            <img class="sr-mini-img" alt="Miniplano" />
            <div class="sr-mini-dots"></div>
          </div>

          <!-- Optional Info Card (toggled from desktop or mobile ··· menu) -->
          <div class="sr-info-pop" hidden>
            <div class="sr-info-head">
              <strong class="sr-info-title"></strong>
              <button type="button" class="sr-info-close" aria-label="Cerrar información">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
              </button>
            </div>
            <p class="sr-info-text"></p>
            <span class="sr-info-meta"></span>
          </div>

          <!-- Desktop minimal bottom bar -->
          <div class="sr-hud-bottom sr-hud sr-desktop-only">
            <button type="button" class="sr-bar-btn sr-to-plan">← Planta</button>
            <span class="sr-bar-sep">·</span>
            <span class="sr-bar-name"></span>
            <span class="sr-bar-sep">·</span>
            <button type="button" class="sr-bar-btn sr-toggle-strip" aria-expanded="false">Vistas</button>
            <button type="button" class="sr-bar-btn sr-open-compare" hidden>Comparar</button>
            <button type="button" class="sr-bar-btn sr-toggle-info" aria-pressed="false">Info</button>
            <button type="button" class="sr-bar-btn sr-toggle-fs" aria-label="Pantalla completa">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3m13-5v3a2 2 0 0 1-2 2h-3"/></svg>
            </button>
          </div>

          <!-- Optional desktop thumbnail strip -->
          <div class="sr-strip sr-desktop-only" hidden></div>

          <!-- Mobile bottom thumb-zone: ONLY 2 controls (Espacios + ⋯) -->
          <div class="sr-mobile-bar sr-hud sr-mobile-only">
            <button type="button" class="sr-pill-btn sr-open-sheet" aria-expanded="false">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h10"/></svg>
              <span>Espacios</span>
            </button>
            <button type="button" class="sr-pill-btn sr-open-menu" aria-label="Más opciones" aria-expanded="false">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>
            </button>
          </div>

          <!-- Mobile overflow menu (⋯) -->
          <div class="sr-more-menu" hidden>
            <button type="button" class="sr-menu-item sr-toggle-info">Info del espacio</button>
            <button type="button" class="sr-menu-item sr-open-compare" hidden>Comparar vistas</button>
            <button type="button" class="sr-menu-item sr-menu-bim">Ver capa BIM en planta</button>
            <button type="button" class="sr-menu-item sr-toggle-fs">Pantalla completa</button>
          </div>

          <!-- Discrete Side-by-Side Compare Overlay -->
          <div class="sr-compare" role="dialog" aria-label="Comparar vistas" hidden>
            <div class="sr-cmp-bar">
              <div class="sr-cmp-tabs"></div>
              <div class="sr-cmp-right">
                <span class="sr-badge-pill sr-badge-muted sr-cmp-mode"></span>
                <button type="button" class="sr-bar-btn sr-cmp-reset" hidden>Restablecer</button>
                <button type="button" class="sr-cmp-close" aria-label="Cerrar comparación">Cerrar</button>
              </div>
            </div>
            <div class="sr-cmp-grid">
              <div class="sr-cmp-pane sr-cmp-left">
                <img class="sr-cmp-img-l" alt="" draggable="false" />
                <span class="sr-cmp-label sr-cmp-lbl-l"></span>
              </div>
              <div class="sr-cmp-pane sr-cmp-right-pane">
                <img class="sr-cmp-img-r" alt="" draggable="false" />
                <span class="sr-cmp-label sr-cmp-lbl-r"></span>
              </div>
            </div>
          </div>

          <!-- Mobile Bottom Sheet (Espacios + Miniplano bajo demanda) -->
          <div class="sr-sheet-backdrop" hidden></div>
          <div class="sr-sheet" role="dialog" aria-label="Lista de espacios" hidden>
            <div class="sr-sheet-handle"><span></span></div>
            <div class="sr-sheet-header">
              <strong>Espacios</strong>
              <button type="button" class="sr-sheet-close" aria-label="Cerrar lista">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
              </button>
            </div>
            <div class="sr-sheet-mini">
              <img class="sr-sheet-mini-img" alt="Miniplano" />
              <div class="sr-sheet-mini-dots"></div>
            </div>
            <div class="sr-sheet-list"></div>
          </div>
        </section>

        <!-- 4. PHASE 2 PLACEHOLDER (Chalet Charta & Ruitoque Ocean House) -->
        <section class="sr-layer sr-phase2" aria-label="Próximamente" hidden>
          <img class="sr-p2-img" alt="" />
          <div class="sr-opening-scrim"></div>
          <div class="sr-opening-content">
            <span class="sr-eyebrow">Arquitectura lista · Fase 2</span>
            <h2 class="sr-p2-title"></h2>
            <p class="sr-p2-desc"></p>
            <div class="sr-p2-chips"></div>
            <div class="sr-opening-actions">
              <button type="button" class="sr-btn-primary sr-go-cerro">Ver piloto Cerro de la Cruz</button>
              <button type="button" class="sr-btn-ghost sr-open-render">Ver Render</button>
            </div>
          </div>
        </section>`;
  BS.renderTemplate = function (root) {
    const existingShell = root.querySelector('.sr-shell');
    if (existingShell && existingShell.querySelector('.sr-opening')) {
      if (!existingShell.querySelector('.sr-plan')) {
        existingShell.insertAdjacentHTML('beforeend', REST_HTML);
      }
      return;
    }
    root.innerHTML = `<div class="sr-shell" data-view="opening">${OPENING_HTML}${REST_HTML}</div>`;
  };
})(window.BuenSitioTour = window.BuenSitioTour || {});
