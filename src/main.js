// src/main.js
import * as THREE from 'three';
import { ARButton } from 'three/examples/jsm/webxr/ARButton.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.01, 20);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.xr.enabled = true;
document.body.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 0.6));
const light = new THREE.DirectionalLight(0xffffff, 1);
light.position.set(1, 1, 1);
scene.add(light);

// ARButton
document.getElementById('arButton').addEventListener('click', () => {
  document.body.appendChild(ARButton.createButton(renderer, { requiredFeatures: ['hit-test'] }));
});

// Загрузка модели (положи Duck.glb в папку public)
const loader = new GLTFLoader();
let chairModel = null;
loader.load('/Duck.glb', (gltf) => {
  chairModel = gltf.scene;
  chairModel.scale.set(0.1, 0.1, 0.1);
}, undefined, (err) => console.error(err));

// Hit-test: запрос хит-ресурса и размещение модели при событии select
let hitTestSource = null;
let localSpace = null;
let reticle = null; // можно создать ретикл для предварительного позиционирования

// Контроллер для обработки выбора (select)
const controller = renderer.xr.getController(0);
controller.addEventListener('select', () => {
  if (!chairModel || !reticle) return;
  const clone = chairModel.clone();
  clone.position.copy(reticle.position);
  clone.quaternion.copy(reticle.quaternion);
  scene.add(clone);
});
scene.add(controller);

// Создадим ретикл (простая плоскость/mesh)
reticle = new THREE.Mesh(
  new THREE.RingGeometry(0.08, 0.1, 32).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0x00ff00 })
);
reticle.matrixAutoUpdate = false;
reticle.visible = false;
scene.add(reticle);

// Анимационный цикл с hit-test
renderer.setAnimationLoop((time, frame) => {
  if (frame) {
    const session = renderer.xr.getSession();
    if (session && !hitTestSource) {
      // запросим reference space viewer и hit test source
      session.requestReferenceSpace('viewer').then((refSpace) => {
        session.requestHitTestSource({ space: refSpace }).then((source) => {
          hitTestSource = source;
        });
      });
      session.requestReferenceSpace('local').then((ref) => {
        localSpace = ref;
      });
    }

    if (hitTestSource && localSpace) {
      const hitTestResults = frame.getHitTestResults(hitTestSource);
      if (hitTestResults.length > 0) {
        const hit = hitTestResults[0];
        const pose = hit.getPose(localSpace);
        reticle.visible = true;
        reticle.matrix.fromArray(pose.transform.matrix);
      } else {
        reticle.visible = false;
      }
    }
  }

  renderer.render(scene, camera);
});

// ресайз
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
