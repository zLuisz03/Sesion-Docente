// --- VARIABLES GLOBALES DE LA APLICACIÓN ---
let S = 1500; // Área de superficie disponible por defecto (cm²)
let activeShape = 'sphere'; // sphere, cylinder, cone, prism
let isAutoRotating = true;
let isWireframeOnly = false;

// Estado dimensional actual de los recipientes
const state = {
    sphere: { r: 10.93 },
    cylinder: { r: 8.92 },
    cone: { r: 10.93 },
    prism: { x: 15.81 }
};

// --- ELEMENTOS DEL DOM ---
const materialInput = document.getElementById('materialInput');
const shapeCards = document.querySelectorAll('.shape-card');

// Sliders y Badges
const cylinderSlider = document.getElementById('cylinderRadiusSlider');
const cylinderValBadge = document.getElementById('cylinderRadiusVal');
const cylinderMinLabel = document.getElementById('cylinderRadiusMin');
const cylinderMaxLabel = document.getElementById('cylinderRadiusMax');

const coneSlider = document.getElementById('coneRadiusSlider');
const coneValBadge = document.getElementById('coneRadiusVal');
const coneMinLabel = document.getElementById('coneRadiusMin');
const coneMaxLabel = document.getElementById('coneRadiusMax');

const prismSlider = document.getElementById('prismWidthSlider');
const prismValBadge = document.getElementById('prismWidthVal');
const prismMinLabel = document.getElementById('prismWidthMin');
const prismMaxLabel = document.getElementById('prismWidthMax');

// Controles y Teoría
const controlSphere = document.getElementById('control-sphere');
const controlCylinder = document.getElementById('control-cylinder');
const controlCone = document.getElementById('control-cone');
const controlPrism = document.getElementById('control-prism');

const theorySphere = document.getElementById('theory-sphere');
const theoryCylinder = document.getElementById('theory-cylinder');
const theoryCone = document.getElementById('theory-cone');
const theoryPrism = document.getElementById('theory-prism');

// Panel de Resultados (Métricas)
const volumeDisplay = document.getElementById('volumeDisplay');
const volumeLitersDisplay = document.getElementById('volumeLitersDisplay');
const dim1Label = document.getElementById('dim1Label');
const dim1Val = document.getElementById('dim1Val');
const dim2Label = document.getElementById('dim2Label');
const dim2Val = document.getElementById('dim2Val');
const dim3Label = document.getElementById('dim3Label');
const dim3Val = document.getElementById('dim3Val');
const dim4Label = document.getElementById('dim4Label');
const dim4Val = document.getElementById('dim4Val');

// Panel de Optimización
const efficiencyPercent = document.getElementById('efficiencyPercent');
const progressBar = document.getElementById('progressBar');
const maxVolumeVal = document.getElementById('maxVolumeVal');
const btnOptimize = document.getElementById('btnOptimize');

// Acordeón de teoría
const theoryAccordion = document.getElementById('theoryAccordion');

// Overlays del Visor 3D
const activeShapeTag = document.getElementById('activeShapeTag');
const btnAutoRotate = document.getElementById('btnAutoRotate');
const btnResetCamera = document.getElementById('btnResetCamera');
const btnWireframe = document.getElementById('btnWireframe');
const threeLoading = document.getElementById('threeLoading');

// --- VARIABLES DE THREE.JS ---
let scene, camera, renderer, controls;
let containerMesh, edgesLine;
const visualScale = 0.25; // Factor de escala para que se vea bien en el visor (1 cm = 0.25 unidades 3D)

// Materiales de Three.js
let glassMaterial, glowWireframeMaterial;

// --- INICIALIZACIÓN ---
document.addEventListener('DOMContentLoaded', () => {
    initThree();
    setupEventListeners();
    recalculateLimits();
    updateApp();
    
    // Ocultar el loading indicator del 3D una vez inicializado
    if (threeLoading) {
        threeLoading.style.opacity = 0;
        setTimeout(() => threeLoading.style.display = 'none', 500);
    }
});

// --- ENTORNO 3D (THREE.JS) ---
function initThree() {
    const canvas = document.getElementById('canvas3d');
    const container = canvas.parentElement;
    
    // 1. Escena
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090c13);
    // Niebla sutil para profundidad
    scene.fog = new THREE.FogExp2(0x090c13, 0.08);

    // 2. Cámara
    camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 100);
    camera.position.set(10, 8, 12);

    // 3. Renderizador
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // 4. Controles orbitales
    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxPolarAngle = Math.PI / 2 + 0.05; // No permitir ver debajo del suelo
    controls.minDistance = 3;
    controls.maxDistance = 30;

    // 5. Iluminación Premium (Estilo Estudio de Diseño)
    const ambientLight = new THREE.AmbientLight(0x1a2436, 1.5);
    scene.add(ambientLight);

    // Luz clave principal (cálida / blanca suave)
    const mainLight = new THREE.DirectionalLight(0xffffff, 1.2);
    mainLight.position.set(8, 12, 6);
    mainLight.castShadow = true;
    mainLight.shadow.mapSize.width = 2048;
    mainLight.shadow.mapSize.height = 2048;
    mainLight.shadow.bias = -0.001;
    scene.add(mainLight);

    // Luz de relleno azulada desde atrás
    const fillLight = new THREE.DirectionalLight(0x00f0ff, 0.8);
    fillLight.position.set(-8, 5, -6);
    scene.add(fillLight);

    // Luz de realce morada desde abajo para toques estéticos cyberpunk
    const rimLight = new THREE.PointLight(0xbd00ff, 2.5, 15);
    rimLight.position.set(0, -1, 0);
    scene.add(rimLight);

    // 6. Suelo / Grilla de Referencia Neon
    const gridHelper = new THREE.GridHelper(30, 30, 0x00f0ff, 0x1d283d);
    gridHelper.position.y = 0;
    // Modificar ligeramente la opacidad del material de la grilla
    gridHelper.material.transparent = true;
    gridHelper.material.opacity = 0.4;
    scene.add(gridHelper);

    // Espejo sutil / Suelo reflectante ficticio
    const floorGeo = new THREE.PlaneGeometry(30, 30);
    const floorMat = new THREE.MeshStandardMaterial({
        color: 0x080b11,
        roughness: 0.8,
        metalness: 0.1,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.01;
    floor.receiveShadow = true;
    scene.add(floor);

    // 7. Materiales del Recipiente (Cristal Tecnológico Holográfico)
    glassMaterial = new THREE.MeshPhysicalMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.35,
        transmission: 0.7, // Translucidez física
        roughness: 0.1,
        metalness: 0.15,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        side: THREE.DoubleSide,
        depthWrite: false, // Previene artefactos de renderizado en caras traseras transparentes
    });

    glowWireframeMaterial = new THREE.LineBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.8,
        linewidth: 2 // Nota: linewidth > 1 usualmente no se renderiza en WebGL debido a restricciones del driver, se usa EdgesGeometry
    });

    // 8. Crear contenedores vacíos para la malla
    containerMesh = new THREE.Mesh();
    edgesLine = new THREE.LineSegments();
    scene.add(containerMesh);
    scene.add(edgesLine);

    // 9. Loop de Animación
    animate();

    // Redimensionado del canvas
    window.addEventListener('resize', onWindowResize);
}

function animate() {
    requestAnimationFrame(animate);

    // Rotación automática si está activada
    if (isAutoRotating && containerMesh) {
        containerMesh.rotation.y += 0.005;
        edgesLine.rotation.y += 0.005;
    }

    controls.update();
    renderer.render(scene, camera);
}

function onWindowResize() {
    const canvas = document.getElementById('canvas3d');
    const container = canvas.parentElement;
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
}

// --- LÓGICA Y CÁLCULOS MATEMÁTICOS ---

function setupEventListeners() {
    // Input del Área de Superficie
    materialInput.addEventListener('input', () => {
        let value = parseFloat(materialInput.value);
        if (isNaN(value) || value < 100) value = 100;
        if (value > 10000) value = 10000;
        
        S = value;
        recalculateLimits();
        updateApp();
    });

    materialInput.addEventListener('blur', () => {
        if (materialInput.value === '' || parseFloat(materialInput.value) < 100) {
            materialInput.value = 100;
            S = 100;
            recalculateLimits();
            updateApp();
        }
    });

    // Cambiar de figura geométrica
    shapeCards.forEach(card => {
        card.addEventListener('click', () => {
            shapeCards.forEach(c => c.classList.remove('active'));
            card.classList.add('active');
            activeShape = card.dataset.shape;
            
            // Actualizar etiqueta flotante 3D
            const namesMap = {
                sphere: 'Esfera',
                cylinder: 'Cilindro Cerrado',
                cone: 'Cono con Base',
                prism: 'Prisma Rectangular (Base Cuadrada)'
            };
            activeShapeTag.textContent = namesMap[activeShape];

            // Mostrar/Ocultar paneles de control correspondientes
            controlSphere.style.display = activeShape === 'sphere' ? 'block' : 'none';
            controlCylinder.style.display = activeShape === 'cylinder' ? 'block' : 'none';
            controlCone.style.display = activeShape === 'cone' ? 'block' : 'none';
            controlPrism.style.display = activeShape === 'prism' ? 'block' : 'none';

            // Mostrar/Ocultar fórmulas teóricas
            theorySphere.style.display = activeShape === 'sphere' ? 'block' : 'none';
            theoryCylinder.style.display = activeShape === 'cylinder' ? 'block' : 'none';
            theoryCone.style.display = activeShape === 'cone' ? 'block' : 'none';
            theoryPrism.style.display = activeShape === 'prism' ? 'block' : 'none';

            // Habilitar/Deshabilitar botón de optimizar (esfera siempre está al 100%)
            if (activeShape === 'sphere') {
                btnOptimize.classList.add('disabled');
            } else {
                btnOptimize.classList.remove('disabled');
            }

            updateApp();
        });
    });

    // Sliders
    cylinderSlider.addEventListener('input', (e) => {
        state.cylinder.r = parseFloat(e.target.value);
        updateApp();
    });

    coneSlider.addEventListener('input', (e) => {
        state.cone.r = parseFloat(e.target.value);
        updateApp();
    });

    prismSlider.addEventListener('input', (e) => {
        state.prism.x = parseFloat(e.target.value);
        updateApp();
    });

    // Acordeón de teoría
    theoryAccordion.addEventListener('click', (e) => {
        // Solo alternar si se hace click en la cabecera
        if (e.target.closest('.theory-title')) {
            theoryAccordion.classList.toggle('expanded');
        }
    });

    // Botones Flotantes del Visor
    btnAutoRotate.addEventListener('click', () => {
        isAutoRotating = !isAutoRotating;
        btnAutoRotate.classList.toggle('active', isAutoRotating);
    });

    btnResetCamera.addEventListener('click', () => {
        controls.reset();
        camera.position.set(10, 8, 12);
        controls.target.set(0, 2, 0); // apuntar un poco más arriba del suelo
    });

    btnWireframe.addEventListener('click', () => {
        isWireframeOnly = !isWireframeOnly;
        btnWireframe.classList.toggle('active', isWireframeOnly);
        
        // Actualizar material de Three.js
        if (isWireframeOnly) {
            glassMaterial.opacity = 0.05;
            glassMaterial.transmission = 0;
            glassMaterial.depthWrite = true;
        } else {
            glassMaterial.opacity = 0.35;
            glassMaterial.transmission = 0.7;
            glassMaterial.depthWrite = false;
        }
        
        // Cambiar icono
        const icon = btnWireframe.querySelector('i');
        if (isWireframeOnly) {
            icon.className = 'fa-solid fa-border-none';
        } else {
            icon.className = 'fa-solid fa-border-all';
        }
    });

    // Botón de Auto-Optimización
    btnOptimize.addEventListener('click', () => {
        if (activeShape === 'sphere') return;
        
        let targetVal = 0;
        let slider = null;
        let stateKey = '';

        if (activeShape === 'cylinder') {
            targetVal = Math.sqrt(S / (6 * Math.PI)); // R óptimo
            slider = cylinderSlider;
            stateKey = 'r';
        } else if (activeShape === 'cone') {
            targetVal = Math.sqrt(S / (4 * Math.PI)); // R óptimo
            slider = coneSlider;
            stateKey = 'r';
        } else if (activeShape === 'prism') {
            targetVal = Math.sqrt(S / 6); // x óptimo
            slider = prismSlider;
            stateKey = 'x';
        }

        // Animación fluida para deslizar hacia el valor óptimo
        animateSliderTo(slider, stateKey, targetVal);
    });
}

// Recalcular los límites máximos y mínimos de los sliders según el material S disponible
function recalculateLimits() {
    // 1. Cilindro: R_max = sqrt(S / 2pi)
    const cylRMax = Math.sqrt(S / (2 * Math.PI));
    // Rango seguro: 5% a 97% del máximo
    const cylMin = Math.max(0.5, cylRMax * 0.05);
    const cylMax = cylRMax * 0.97;
    
    cylinderSlider.min = cylMin.toFixed(2);
    cylinderSlider.max = cylMax.toFixed(2);
    cylinderMinLabel.textContent = cylMin.toFixed(1) + ' cm';
    cylinderMaxLabel.textContent = cylMax.toFixed(1) + ' cm';
    
    // Ajustar valor si se sale de rango
    if (state.cylinder.r > cylMax || state.cylinder.r < cylMin) {
        state.cylinder.r = Math.sqrt(S / (6 * Math.PI)); // Resetear al óptimo
    }
    cylinderSlider.value = state.cylinder.r.toFixed(2);

    // 2. Cono: R_max = sqrt(S / 2pi) (para asegurar L > R)
    const coneRMax = Math.sqrt(S / (2 * Math.PI));
    const coneMin = Math.max(0.5, coneRMax * 0.05);
    const coneMax = coneRMax * 0.95; // 95% para evitar inestabilidad en la generatriz
    
    coneSlider.min = coneMin.toFixed(2);
    coneSlider.max = coneMax.toFixed(2);
    coneMinLabel.textContent = coneMin.toFixed(1) + ' cm';
    coneMaxLabel.textContent = coneMax.toFixed(1) + ' cm';
    
    if (state.cone.r > coneMax || state.cone.r < coneMin) {
        state.cone.r = Math.sqrt(S / (4 * Math.PI)); // Resetear al óptimo
    }
    coneSlider.value = state.cone.r.toFixed(2);

    // 3. Prisma: x_max = sqrt(S / 2)
    const prismXMax = Math.sqrt(S / 2);
    const prismMin = Math.max(0.5, prismXMax * 0.05);
    const prismMax = prismXMax * 0.97;
    
    prismSlider.min = prismMin.toFixed(2);
    prismSlider.max = prismMax.toFixed(2);
    prismMinLabel.textContent = prismMin.toFixed(1) + ' cm';
    prismMaxLabel.textContent = prismMax.toFixed(1) + ' cm';
    
    if (state.prism.x > prismMax || state.prism.x < prismMin) {
        state.prism.x = Math.sqrt(S / 6); // Resetear al óptimo
    }
    prismSlider.value = state.prism.x.toFixed(2);
}

// Función para animar el slider hacia el óptimo matemáticamente
function animateSliderTo(slider, stateKey, targetVal) {
    const startVal = parseFloat(slider.value);
    const duration = 800; // ms
    const startTime = performance.now();

    function step(now) {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / duration, 1);
        
        // Easing de desaceleración (easeOutCubic)
        const ease = 1 - Math.pow(1 - progress, 3);
        const currentVal = startVal + (targetVal - startVal) * ease;
        
        slider.value = currentVal.toFixed(2);
        state[activeShape][stateKey] = currentVal;
        
        updateApp();

        if (progress < 1) {
            requestAnimationFrame(step);
        }
    }
    requestAnimationFrame(step);
}

// Actualiza todas las métricas, textos de la UI y deforma la figura en 3D
function updateApp() {
    let V = 0;
    let V_opt = 0;
    let dim1 = 0, dim2 = 0, dim3 = 0, dim4 = 0;
    let label1 = '', label2 = '', label3 = '', label4 = '';

    // Color del material 3D según la figura seleccionada
    const colorsMap = {
        sphere: 0x00f0ff,   // Cian
        cylinder: 0x00e676, // Verde
        cone: 0xffb300,     // Amarillo/Dorado
        prism: 0xbd00ff    // Morado/Magenta
    };
    glassMaterial.color.setHex(colorsMap[activeShape]);
    glowWireframeMaterial.color.setHex(colorsMap[activeShape]);

    if (activeShape === 'sphere') {
        // Esfera
        const r = Math.sqrt(S / (4 * Math.PI));
        V = (4 / 3) * Math.PI * Math.pow(r, 3);
        V_opt = V; // La esfera es siempre su propio óptimo

        dim1 = r;
        dim2 = 2 * r; // Diámetro
        dim3 = 0; // Sin base individual
        dim4 = S; // Toda la superficie es lateral/total

        label1 = 'Radio (R)';
        label2 = 'Diámetro (D)';
        label3 = 'Área Base';
        label4 = 'Área Superficial';

        // Actualizar UI badges
        dim1Val.innerHTML = `${dim1.toFixed(2)} <span class="unit">cm</span>`;
        dim2Val.innerHTML = `${dim2.toFixed(2)} <span class="unit">cm</span>`;
        dim3Val.innerHTML = `N/A`;
        dim4Val.innerHTML = `${dim4.toFixed(1)} <span class="unit">cm²</span>`;

        update3DShape('sphere', r);

    } else if (activeShape === 'cylinder') {
        // Cilindro
        const r = state.cylinder.r;
        cylinderValBadge.textContent = r.toFixed(1) + ' cm';
        
        // H = (S - 2pi R^2) / 2pi R
        const h = (S - 2 * Math.PI * r * r) / (2 * Math.PI * r);
        V = Math.PI * r * r * h;

        // Óptimo: H = 2R => R_opt = sqrt(S/6pi)
        const rOpt = Math.sqrt(S / (6 * Math.PI));
        const hOpt = 2 * rOpt;
        V_opt = Math.PI * rOpt * rOpt * hOpt;

        dim1 = r;
        dim2 = h;
        dim3 = 2 * Math.PI * r * r; // Área de las 2 tapas
        dim4 = 2 * Math.PI * r * h; // Área de la pared lateral

        label1 = 'Radio (R)';
        label2 = 'Altura (H)';
        label3 = 'Área Tapas (A<sub>b</sub>)';
        label4 = 'Área Lateral (A<sub>l</sub>)';

        dim1Val.innerHTML = `${dim1.toFixed(2)} <span class="unit">cm</span>`;
        dim2Val.innerHTML = `${dim2.toFixed(2)} <span class="unit">cm</span>`;
        dim3Val.innerHTML = `${dim3.toFixed(1)} <span class="unit">cm²</span>`;
        dim4Val.innerHTML = `${dim4.toFixed(1)} <span class="unit">cm²</span>`;

        update3DShape('cylinder', r, h);

    } else if (activeShape === 'cone') {
        // Cono
        const r = state.cone.r;
        coneValBadge.textContent = r.toFixed(1) + ' cm';

        // L = (S / pi R) - R
        const L = (S / (Math.PI * r)) - r;
        // H = sqrt(L^2 - R^2)
        const h = Math.sqrt(Math.max(0, L * L - r * r));
        V = (1 / 3) * Math.PI * r * r * h;

        // Óptimo: L = 3R => R_opt = sqrt(S/4pi)
        const rOpt = Math.sqrt(S / (4 * Math.PI));
        const L_opt = 3 * rOpt;
        const hOpt = Math.sqrt(L_opt * L_opt - rOpt * rOpt);
        V_opt = (1 / 3) * Math.PI * rOpt * rOpt * hOpt;

        dim1 = r;
        dim2 = h;
        dim3 = Math.PI * r * r; // Área de la base circular
        dim4 = Math.PI * r * L; // Área lateral cónica

        label1 = 'Radio (R)';
        label2 = 'Altura (H)';
        label3 = 'Área Base (A<sub>b</sub>)';
        label4 = 'Área Lateral (A<sub>l</sub>)';

        dim1Val.innerHTML = `${dim1.toFixed(2)} <span class="unit">cm</span>`;
        dim2Val.innerHTML = `${dim2.toFixed(2)} <span class="unit">cm</span>`;
        dim3Val.innerHTML = `${dim3.toFixed(1)} <span class="unit">cm²</span>`;
        dim4Val.innerHTML = `${dim4.toFixed(1)} <span class="unit">cm²</span>`;

        update3DShape('cone', r, h);

    } else if (activeShape === 'prism') {
        // Prisma Rectangular (Base Cuadrada)
        const x = state.prism.x;
        prismValBadge.textContent = x.toFixed(1) + ' cm';

        // y = (S - 2x^2) / 4x
        const y = (S - 2 * x * x) / (4 * x);
        V = x * x * y;

        // Óptimo: y = x (Cubo perfecto) => x_opt = sqrt(S / 6)
        const xOpt = Math.sqrt(S / 6);
        V_opt = Math.pow(xOpt, 3);

        dim1 = x;
        dim2 = y;
        dim3 = 2 * x * x; // Área de base + tapa
        dim4 = 4 * x * y; // Área de las 4 caras laterales

        label1 = 'Lado Base (x)';
        label2 = 'Altura (y)';
        label3 = 'Bases (2 × x²)';
        label4 = 'Paredes (4 × xy)';

        dim1Val.innerHTML = `${dim1.toFixed(2)} <span class="unit">cm</span>`;
        dim2Val.innerHTML = `${dim2.toFixed(2)} <span class="unit">cm</span>`;
        dim3Val.innerHTML = `${dim3.toFixed(1)} <span class="unit">cm²</span>`;
        dim4Val.innerHTML = `${dim4.toFixed(1)} <span class="unit">cm²</span>`;

        update3DShape('prism', x, y);
    }

    // Actualizar etiquetas dinámicas de dimensiones
    dim1Label.textContent = label1;
    dim2Label.textContent = label2;
    dim3Label.innerHTML = label3;
    dim4Label.innerHTML = label4;

    // --- CARGAR MÉTRIQUES DE VOLUMEN ---
    volumeDisplay.textContent = `${V.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} cm³`;
    const liters = V / 1000;
    volumeLitersDisplay.textContent = `${liters.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Litros`;

    // --- BARRA DE EFICIENCIA ---
    const efficiency = Math.min(100, (V / V_opt) * 100);
    efficiencyPercent.textContent = `${efficiency.toFixed(0)}%`;
    progressBar.style.width = `${efficiency}%`;
    maxVolumeVal.textContent = `${V_opt.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} cm³`;

    // Cambiar color de barra según eficiencia
    if (efficiency >= 95) {
        progressBar.style.background = 'linear-gradient(to right, #00f0ff, #00e676)';
        progressBar.style.boxShadow = '0 0 10px rgba(0, 230, 118, 0.5)';
    } else if (efficiency >= 70) {
        progressBar.style.background = 'linear-gradient(to right, #00f0ff, #ffb300)';
        progressBar.style.boxShadow = '0 0 10px rgba(255, 179, 0, 0.3)';
    } else {
        progressBar.style.background = 'linear-gradient(to right, #ffb300, #ff3d00)';
        progressBar.style.boxShadow = '0 0 10px rgba(255, 61, 0, 0.4)';
    }
}

// --- ACTUALIZACIÓN DE GEOMETRÍA EN 3D ---
function update3DShape(shape, p1, p2) {
    if (!scene) return;

    // Eliminar geometrías anteriores
    if (containerMesh.geometry) containerMesh.geometry.dispose();
    if (edgesLine.geometry) edgesLine.geometry.dispose();

    let newGeo;

    if (shape === 'sphere') {
        const visualR = p1 * visualScale;
        newGeo = new THREE.SphereGeometry(visualR, 48, 48);
        
        // Centrar esfera en y = R para que descanse sobre la grilla
        containerMesh.position.y = visualR;
        edgesLine.position.y = visualR;

    } else if (shape === 'cylinder') {
        const visualR = p1 * visualScale;
        const visualH = p2 * visualScale;
        newGeo = new THREE.CylinderGeometry(visualR, visualR, visualH, 48);
        
        // Centrar cilindro para descansar sobre la grilla (y = H/2)
        containerMesh.position.y = visualH / 2;
        edgesLine.position.y = visualH / 2;

    } else if (shape === 'cone') {
        const visualR = p1 * visualScale;
        const visualH = p2 * visualScale;
        newGeo = new THREE.ConeGeometry(visualR, visualH, 48);
        
        // Centrar cono para descansar sobre la grilla (y = H/2)
        containerMesh.position.y = visualH / 2;
        edgesLine.position.y = visualH / 2;

    } else if (shape === 'prism') {
        const visualX = p1 * visualScale;
        const visualY = p2 * visualScale;
        newGeo = new THREE.BoxGeometry(visualX, visualY, visualX);
        
        // Centrar prisma para descansar sobre la grilla (y = y/2)
        containerMesh.position.y = visualY / 2;
        edgesLine.position.y = visualY / 2;
    }

    // Aplicar nuevas geometrías
    containerMesh.geometry = newGeo;
    containerMesh.material = glassMaterial;
    containerMesh.castShadow = true;
    containerMesh.receiveShadow = true;

    // Crear las líneas de contorno neon
    const edgesGeo = new THREE.EdgesGeometry(newGeo);
    edgesLine.geometry = edgesGeo;
    edgesLine.material = glowWireframeMaterial;
}
