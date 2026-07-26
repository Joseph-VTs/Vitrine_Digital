import * as THREE from 'three';

// --- CONFIGURATION ---
const CONFIG = {
    lat: 29.3343, // Salmiya
    lon: 48.0760,
    timezone: 'Asia/Kuwait'
};

// --- ASSET FACTORY (In-Memory Textures) ---
// Generates textures similar to 'threejs-weather' assets
const TextureFactory = {
    createCloud() {
        const canvas = document.createElement('canvas');
        canvas.width = 64; canvas.height = 64;
        const ctx = canvas.getContext('2d');
        const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
        grad.addColorStop(0, 'rgba(255,255,255,0.9)');
        grad.addColorStop(0.4, 'rgba(255,255,255,0.3)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 64, 64);
        return new THREE.CanvasTexture(canvas);
    },
    createRain() {
        const canvas = document.createElement('canvas');
        canvas.width = 32; canvas.height = 64;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#abc'; // Blue-ish tint
        ctx.fillRect(14, 0, 4, 64);
        return new THREE.CanvasTexture(canvas);
    },
    createSnow() {
        const canvas = document.createElement('canvas');
        canvas.width = 32; canvas.height = 32;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(16, 16, 10, 0, Math.PI * 2);
        ctx.fill();
        return new THREE.CanvasTexture(canvas);
    }
};

// --- 3D ENGINE ---
class WeatherStage {
    constructor() {
        this.container = document.getElementById('canvas-container');
        this.scene = new THREE.Scene();
        this.scene.fog = new THREE.FogExp2(0x000000, 0.002);

        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.camera.position.z = 50;

        this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.container.appendChild(this.renderer.domElement);

        // Lighting
        this.ambient = new THREE.AmbientLight(0xffffff, 0.5);
        this.scene.add(this.ambient);

        this.sun = new THREE.DirectionalLight(0xffffff, 1);
        this.sun.position.set(10, 20, 10);
        this.scene.add(this.sun);

        // Sky
        this.createSky();

        // Mouse interaction
        this.mouseX = 0;
        this.mouseY = 0;
        document.addEventListener('mousemove', (e) => {
            this.mouseX = (e.clientX - window.innerWidth / 2) * 0.001;
            this.mouseY = (e.clientY - window.innerHeight / 2) * 0.001;
        });

        window.addEventListener('resize', () => this.resize());

        this.clock = new THREE.Clock();
        this.clouds = [];
        this.particles = null;

        this.animate();
    }

    createSky() {
        const geom = new THREE.SphereGeometry(400, 32, 32);
        const mat = new THREE.MeshBasicMaterial({ color: 0x050505, side: THREE.BackSide });
        this.skyDome = new THREE.Mesh(geom, mat);
        this.scene.add(this.skyDome);
    }

    updateWeather(code, isDay) {
        // Clear existing
        if (this.particles) { this.scene.remove(this.particles); this.particles = null; }
        this.clouds.forEach(c => this.scene.remove(c));
        this.clouds = [];

        // 1. Color Palette
        let skyColor = isDay ? 0x2462e0 : 0x0a0f1c; // Salmiya Day Blue / Night Dark
        let cloudOpacity = 0.5;

        if (code > 2) skyColor = isDay ? 0x8899ac : 0x1c2230; // Cloudy
        if (code >= 50) skyColor = 0x2a303c; // Rain/Storm
        if (code == 0 && !isDay) skyColor = 0x020205; // Clear Night

        gsap.to(this.skyDome.material.color, { r: new THREE.Color(skyColor).r, g: new THREE.Color(skyColor).g, b: new THREE.Color(skyColor).b, duration: 2 });
        this.scene.fog.color.setHex(skyColor);

        // 2. Clouds
        if (code > 0) {
            const count = code > 50 ? 50 : 20;
            const tex = TextureFactory.createCloud();
            const mat = new THREE.SpriteMaterial({ map: tex, color: 0xffffff, opacity: cloudOpacity, transparent: true });

            for (let i = 0; i < count; i++) {
                const cloud = new THREE.Sprite(mat);
                cloud.scale.set(40, 40, 1);
                cloud.position.set((Math.random() - 0.5) * 200, (Math.random() * 40) - 10, (Math.random() - 0.5) * 100);
                this.clouds.push(cloud);
                this.scene.add(cloud);
            }
        }

        // 3. Precip
        if (code >= 51 && code <= 67) this.createPrecip('rain'); // Rain
        else if (code >= 71) this.createPrecip('snow'); // Snow
        else if (code == 0 && !isDay) this.createStars(); // Stars
    }

    createPrecip(type) {
        const count = 3000;
        const geom = new THREE.BufferGeometry();
        const pos = new Float32Array(count * 3);
        const vels = new Float32Array(count);

        for (let i = 0; i < count; i++) {
            pos[i * 3] = (Math.random() - 0.5) * 200;
            pos[i * 3 + 1] = (Math.random() - 0.5) * 200;
            pos[i * 3 + 2] = (Math.random() - 0.5) * 100;
            vels[i] = (Math.random() * 0.5) + 0.5;
        }

        geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));

        const tex = type === 'rain' ? TextureFactory.createRain() : TextureFactory.createSnow();
        const mat = new THREE.PointsMaterial({
            map: tex,
            size: type === 'rain' ? 2 : 1,
            transparent: true,
            opacity: 0.8,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        this.particles = new THREE.Points(geom, mat);
        this.particles.userData = { type: type, vels: vels };
        this.scene.add(this.particles);
    }

    createStars() {
        const geom = new THREE.BufferGeometry();
        const count = 1000;
        const pos = new Float32Array(count * 3);
        for (let i = 0; i < count * 3; i++) pos[i] = (Math.random() - 0.5) * 300;
        geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        const mat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.5, transparent: true });
        this.particles = new THREE.Points(geom, mat);
        this.particles.userData = { type: 'stars' };
        this.scene.add(this.particles);
    }

    animate() {
        requestAnimationFrame(() => this.animate());
        const time = this.clock.getElapsedTime();

        // Parallax
        this.camera.position.x += (this.mouseX * 10 - this.camera.position.x) * 0.05;
        this.camera.position.y += (-this.mouseY * 10 - this.camera.position.y) * 0.05;
        this.camera.lookAt(0, 0, 0);

        // Cloud drift
        this.clouds.forEach((c, i) => {
            c.position.x += 0.02;
            if (c.position.x > 100) c.position.x = -100;
        });

        // Particle Fall
        if (this.particles && this.particles.userData.type !== 'stars') {
            const pos = this.particles.geometry.attributes.position.array;
            const vels = this.particles.userData.vels;
            for (let i = 0; i < pos.length / 3; i++) {
                pos[i * 3 + 1] -= vels[i];
                if (pos[i * 3 + 1] < -50) pos[i * 3 + 1] = 50;
            }
            this.particles.geometry.attributes.position.needsUpdate = true;
        }

        this.renderer.render(this.scene, this.camera);
    }

    resize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }
}

// --- APP LOGIC ---
const App = {
    async init() {
        const stage = new WeatherStage();

        try {
            const url = `https://api.open-meteo.com/v1/forecast?latitude=${CONFIG.lat}&longitude=${CONFIG.lon}&current_weather=true&daily=weathercode,temperature_2m_max,temperature_2m_min&hourly=relativehumidity_2m,visibility,windspeed_10m&timezone=auto`;
            const res = await fetch(url);
            const data = await res.json();

            this.updateUI(data);
            stage.updateWeather(data.current_weather.weathercode, data.current_weather.is_day);

            // Reveal
            document.getElementById('canvas-container').style.opacity = 1;
            gsap.to('#dashboard', { opacity: 1, y: 0, duration: 1, ease: 'power3.out', delay: 0.5 });

        } catch (e) {
            console.error(e);
            document.getElementById('condition').innerText = "OFFLINE MODE";
        }
    },

    updateUI(data) {
        const current = data.current_weather;
        const daily = data.daily;
        const hourly = data.hourly;

        // 1. Icons Map (Lucide)
        const getIcon = (code) => {
            if (code === 0) return 'sun';
            if (code < 3) return 'cloud-sun';
            if (code < 50) return 'cloud';
            if (code < 60) return 'cloud-drizzle';
            if (code < 70) return 'cloud-rain';
            if (code < 80) return 'snowflake';
            return 'cloud-lightning';
        };

        // 2. Main Text
        document.getElementById('temp').innerText = Math.round(current.temperature) + "°";
        document.getElementById('condition').innerText = this.getLabel(current.weathercode);

        // Set Lucide attribute and refresh
        const mainIcon = document.getElementById('main-icon');
        mainIcon.setAttribute('data-lucide', getIcon(current.weathercode));
        mainIcon.classList.remove('spin'); // Stop loader spin

        // 3. Details
        document.getElementById('wind').innerText = current.windspeed + " km/h";
        document.getElementById('humidity').innerText = hourly.relativehumidity_2m[0] + "%";
        document.getElementById('visibility').innerText = (hourly.visibility[0] / 1000).toFixed(1) + " km";

        // 4. Forecast
        const strip = document.getElementById('forecast-strip');
        strip.innerHTML = '';
        for (let i = 1; i <= 4; i++) {
            const day = new Date(daily.time[i]).toLocaleDateString('en-US', { weekday: 'short' });
            const icon = getIcon(daily.weathercode[i]);
            const max = Math.round(daily.temperature_2m_max[i]);

            const el = document.createElement('div');
            el.className = 'forecast-day';
            el.innerHTML = `
                        <span>${day}</span>
                        <i data-lucide="${icon}" size="20"></i>
                        <span>${max}°</span>
                    `;
            strip.appendChild(el);
        }

        // Re-render Icons
        lucide.createIcons();
    },

    getLabel(code) {
        const map = { 0: "Clear", 1: "Fair", 2: "Cloudy", 3: "Overcast", 61: "Rain", 71: "Snow", 95: "Storm" };
        return map[code] || "Variable";
    }
};

App.init();