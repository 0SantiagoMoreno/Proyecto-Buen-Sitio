/* Buen Sitio — resplandor nocturno (postprocesado) */
(function (BS) {
  'use strict';
  BS.createBloom = function (host) {
    let bloomReady = false, bloomAllowed = false;
    let rtScene = null, rtBloomA = null, rtBloomB = null, bloomQuadScene = null, bloomQuadCam = null;
    let brightMat = null, blurMat = null, compMat = null, bloomQuad = null;

    function ensureBloomPipeline() {
      if (bloomReady || !host.renderer || !bloomAllowed) return bloomReady;
      try {
        const w = Math.max(2, host.canvas.width || 640);
        const h = Math.max(2, host.canvas.height || 360);
        const hw = Math.max(2, Math.round(w / 2));
        const hh = Math.max(2, Math.round(h / 2));
        const rtOpts = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat };
        rtScene = new THREE.WebGLRenderTarget(w, h, rtOpts);
        rtBloomA = new THREE.WebGLRenderTarget(hw, hh, rtOpts);
        rtBloomB = new THREE.WebGLRenderTarget(hw, hh, rtOpts);

        const fullVert = `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
        `;
        brightMat = new THREE.ShaderMaterial({
          uniforms: { tDiffuse: { value: rtScene.texture }, uThreshold: { value: 0.84 } },
          vertexShader: fullVert,
          fragmentShader: `
            uniform sampler2D tDiffuse;
            uniform float uThreshold;
            varying vec2 vUv;
            void main() {
              vec3 c = texture2D(tDiffuse, vUv).rgb;
              float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
              float soft = smoothstep(0.76, 0.96, lum);
              gl_FragColor = vec4(c * soft, 1.0);
            }
          `,
          depthWrite: false, depthTest: false
        });
        blurMat = new THREE.ShaderMaterial({
          uniforms: { tDiffuse: { value: rtBloomA.texture }, uDir: { value: new THREE.Vector2(1 / hw, 0) } },
          vertexShader: fullVert,
          fragmentShader: `
            uniform sampler2D tDiffuse;
            uniform vec2 uDir;
            varying vec2 vUv;
            void main() {
              vec3 sum = texture2D(tDiffuse, vUv).rgb * 0.227027;
              sum += texture2D(tDiffuse, vUv + uDir * 1.384615).rgb * 0.316216;
              sum += texture2D(tDiffuse, vUv - uDir * 1.384615).rgb * 0.316216;
              sum += texture2D(tDiffuse, vUv + uDir * 3.230769).rgb * 0.070270;
              sum += texture2D(tDiffuse, vUv - uDir * 3.230769).rgb * 0.070270;
              gl_FragColor = vec4(sum, 1.0);
            }
          `,
          depthWrite: false, depthTest: false
        });
        compMat = new THREE.ShaderMaterial({
          uniforms: { tScene: { value: rtScene.texture }, tBloom: { value: rtBloomA.texture }, uStrength: { value: 0.28 } },
          vertexShader: fullVert,
          fragmentShader: `
            uniform sampler2D tScene;
            uniform sampler2D tBloom;
            uniform float uStrength;
            varying vec2 vUv;
            void main() {
              // No duplicate ACES/gamma pass — rtScene is already ACES+sRGB encoded by Three.js
              vec3 col = texture2D(tScene, vUv).rgb + texture2D(tBloom, vUv).rgb * uStrength;
              gl_FragColor = vec4(col / (vec3(1.0) + col * 0.14), 1.0);
            }
          `,
          depthWrite: false, depthTest: false
        });

        bloomQuadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        bloomQuadScene = new THREE.Scene();
        bloomQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), brightMat);
        bloomQuadScene.add(bloomQuad);
        bloomReady = true;
      } catch (err) {
        bloomReady = false;
        bloomAllowed = false;
      }
      return bloomReady;
    }

    function resizeBloomTargets() {
      if (!bloomReady || !rtScene) return;
      const w = Math.max(2, host.canvas.width || 640);
      const h = Math.max(2, host.canvas.height || 360);
      const hw = Math.max(2, Math.round(w / 2));
      const hh = Math.max(2, Math.round(h / 2));
      rtScene.setSize(w, h);
      rtBloomA.setSize(hw, hh);
      rtBloomB.setSize(hw, hh);
    }

    function render(scene, camera) {
      if (!bloomReady || !rtScene || !rtBloomA || !rtBloomB) return false;
      const hw = Math.max(2, rtBloomA.width), hh = Math.max(2, rtBloomA.height);
      host.renderer.setRenderTarget(rtScene);
      host.renderer.render(scene, camera);

      bloomQuad.material = brightMat;
      brightMat.uniforms.tDiffuse.value = rtScene.texture;
      host.renderer.setRenderTarget(rtBloomA);
      host.renderer.render(bloomQuadScene, bloomQuadCam);

      bloomQuad.material = blurMat;
      blurMat.uniforms.tDiffuse.value = rtBloomA.texture;
      blurMat.uniforms.uDir.value.set(1 / hw, 0);
      host.renderer.setRenderTarget(rtBloomB);
      host.renderer.render(bloomQuadScene, bloomQuadCam);

      blurMat.uniforms.tDiffuse.value = rtBloomB.texture;
      blurMat.uniforms.uDir.value.set(0, 1 / hh);
      host.renderer.setRenderTarget(rtBloomA);
      host.renderer.render(bloomQuadScene, bloomQuadCam);

      bloomQuad.material = compMat;
      compMat.uniforms.tScene.value = rtScene.texture;
      compMat.uniforms.tBloom.value = rtBloomA.texture;
      host.renderer.setRenderTarget(null);
      host.renderer.render(bloomQuadScene, bloomQuadCam);
      return true;
    }

    function dispose() {
      [rtScene, rtBloomA, rtBloomB].forEach(rt => {
        if (rt) { try { rt.dispose(); } catch (e) {} }
      });
      rtScene = null; rtBloomA = null; rtBloomB = null;
      [brightMat, blurMat, compMat].forEach(mat => {
        if (mat) { try { mat.dispose(); } catch (e) {} }
      });
      brightMat = null; blurMat = null; compMat = null;
      if (bloomQuad && bloomQuad.geometry) {
        try { bloomQuad.geometry.dispose(); } catch (e) {}
      }
      bloomQuad = null; bloomQuadScene = null; bloomQuadCam = null;
      bloomReady = false;
    }

    return {
      ensure: ensureBloomPipeline,
      resize: resizeBloomTargets,
      render,
      dispose,
      allow(flag) { bloomAllowed = flag; },
      get ready() { return bloomReady; }
    };
  };
})(window.BuenSitioStudio3D = window.BuenSitioStudio3D || { models: {} });
