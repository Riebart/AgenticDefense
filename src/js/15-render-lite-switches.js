            /* =========================================================================
             * 14c. OPT-IN RENDER-COST TEST SWITCHES (no effect unless ?lite=...)
             * Comma-separated, e.g. index.html?perf=1&scenario=lite-glow&lite=glow
             *   overlay  hide the full-viewport #app::after scanline layer
             *   anim     disable every CSS animation and transition
             *   hud      no .tele-fill width transition; skip DOM writes whose value is unchanged
             *   glow     ignore ctx.shadowBlur (upper bound for removing canvas glow)
             *   dpr1     report devicePixelRatio as 1
             *   modal    remove backdrop-filter blur from start/pause/game-over overlays
             *   idle     skip canvas redraws while not playing/breaching (draws once per mode or resize)
             * Diagnostic only: these never change simulation state.
             * ========================================================================= */
            (function liteSwitches() {
                if (typeof location === 'undefined' || typeof URLSearchParams === 'undefined') return;
                const raw = new URLSearchParams(location.search).get('lite');
                if (!raw) return;
                const on = new Set(raw.split(',').map((s) => s.trim()).filter(Boolean));
                window.__lite = Array.from(on);

                const css = [];
                if (on.has('overlay')) css.push('#app::after{display:none!important}');
                if (on.has('anim')) css.push('*,*::before,*::after{animation:none!important;transition:none!important}');
                if (on.has('hud')) css.push('.tele-fill{transition:none!important}');
                if (on.has('modal')) css.push('.overlay{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}');
                if (css.length) {
                    const styleEl = document.createElement('style');
                    styleEl.id = 'lite-switches';
                    styleEl.textContent = css.join('\n');
                    document.head.appendChild(styleEl);
                }

                if (on.has('dpr1')) {
                    Object.defineProperty(window, 'devicePixelRatio', { configurable: true, get: () => 1 });
                }

                if (on.has('glow')) {
                    Object.defineProperty(ctx, 'shadowBlur', { configurable: true, get: () => 0, set: () => { } });
                }

                if (on.has('idle')) {
                    const drawFrame = render;
                    let lastMode = null;
                    let lastW = -1;
                    let lastH = -1;
                    render = function liteIdleRender() {
                        const active = gameMode === 'playing' || gameMode === 'breaching';
                        if (!active && gameMode === lastMode && canvas.width === lastW && canvas.height === lastH) return;
                        lastMode = gameMode;
                        lastW = canvas.width;
                        lastH = canvas.height;
                        drawFrame();
                    };
                }

                if (on.has('hud')) {
                    const textDesc = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent');
                    Object.defineProperty(Node.prototype, 'textContent', {
                        configurable: true,
                        enumerable: textDesc.enumerable,
                        get: textDesc.get,
                        set: function (v) {
                            const s = v == null ? '' : String(v);
                            if (this.nodeType === 1) {
                                const kids = this.childNodes;
                                if (kids.length === 0 && s === '') return;
                                if (kids.length === 1 && kids[0].nodeType === 3 && kids[0].data === s) return;
                            }
                            textDesc.set.call(this, v);
                        }
                    });

                    const classDesc = Object.getOwnPropertyDescriptor(Element.prototype, 'className');
                    Object.defineProperty(Element.prototype, 'className', {
                        configurable: true,
                        enumerable: classDesc.enumerable,
                        get: classDesc.get,
                        set: function (v) {
                            if (classDesc.get.call(this) === String(v)) return;
                            classDesc.set.call(this, v);
                        }
                    });

                    const htmlDesc = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
                    let lastRosterHtml = null;
                    Object.defineProperty(Element.prototype, 'innerHTML', {
                        configurable: true,
                        enumerable: htmlDesc.enumerable,
                        get: htmlDesc.get,
                        set: function (v) {
                            if (this === rosterStrip) {
                                const s = String(v);
                                if (s === lastRosterHtml) return;
                                lastRosterHtml = s;
                            }
                            htmlDesc.set.call(this, v);
                        }
                    });
                }

                console.info('[lite] active:', window.__lite.join(','));
            })();
