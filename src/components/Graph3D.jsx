import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';

const FOLDER_PALETTE = [
  '#8b5cf6', // Violet
  '#22d3ee', // Cyan
  '#ec4899', // Pink
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#60a5fa', // Blue
  '#f43f5e', // Rose
  '#a3e635', // Lime
];

export const DEFAULT_APPEARANCE = {
  preset: 'cosmic',
  bgColor: '#05070e',
  showStars: true,
  nodeColorMode: 'folder', // 'folder' | 'custom' | 'degree'
  customNodeColor: '#8b5cf6',
  nodeSizeScale: 1.0,
  nodeGlow: 0.45,
  edgeColor: '#64748b',
  edgeOpacity: 0.3,
  labelSize: 11.5,
};

export function getFolderColor(folder, folders = []) {
  if (!folder || folder === 'Root') return '#a78bfa';
  const idx = folders.indexOf(folder);
  const safeIdx = idx >= 0 ? idx : Math.abs([...folder].reduce((a, c) => a + c.charCodeAt(0), 0));
  return FOLDER_PALETTE[safeIdx % FOLDER_PALETTE.length];
}

function getDegreeColor(degree) {
  const t = Math.min(1, degree / 12);
  const c = new THREE.Color().setHSL(0.72 - t * 0.25, 0.85, 0.58);
  return `#${c.getHexString()}`;
}

function createGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(48, 48, 3, 48, 48, 48);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.55)');
  grad.addColorStop(0.65, 'rgba(255,255,255,0.12)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 96, 96);
  return new THREE.CanvasTexture(canvas);
}

export default function Graph3D({
  graph,
  selectedNodeId,
  hoveredNodeId,
  matchedIds,
  showLabels,
  autoRotate,
  cameraCommand,
  appearance = DEFAULT_APPEARANCE,
  onHoverNode,
  onSelectNode,
}) {
  const containerRef = useRef(null);
  const stateRef = useRef({
    scene: null,
    camera: null,
    renderer: null,
    labelRenderer: null,
    controls: null,
    stars: null,
    sharedSphereGeo: null,
    nodeMap: new Map(),
    nodeArray: [],
    edges: [],
    edgeSegments: null,
    neighborMap: new Map(),
    selectedId: null,
    hoveredId: null,
    matchedIds: null,
    showLabels: true,
    autoRotate: false,
    appearance: DEFAULT_APPEARANCE,
    physicsAlpha: 1.0,
    flyTarget: null,
    glowTexture: null,
    graphGroup: null,
    edgeGroup: null,
  });

  const callbacksRef = useRef({ onHoverNode, onSelectNode });
  callbacksRef.current = { onHoverNode, onSelectNode };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x05070e, 0.0013);

    const camera = new THREE.PerspectiveCamera(58, width / height, 0.5, 2500);
    camera.position.set(0, 60, 230);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    container.appendChild(renderer.domElement);

    const labelRenderer = new CSS2DRenderer();
    labelRenderer.setSize(width, height);
    labelRenderer.domElement.style.position = 'absolute';
    labelRenderer.domElement.style.top = '0';
    labelRenderer.domElement.style.left = '0';
    labelRenderer.domElement.style.pointerEvents = 'none';
    container.appendChild(labelRenderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.rotateSpeed = 0.75;
    controls.zoomSpeed = 1.1;
    controls.minDistance = 24;
    controls.maxDistance = 1100;

    scene.add(new THREE.AmbientLight(0xffffff, 0.72));
    const keyLight = new THREE.PointLight(0xa78bfa, 2.2, 700);
    keyLight.position.set(120, 140, 120);
    scene.add(keyLight);

    const fillLight = new THREE.PointLight(0x22d3ee, 1.8, 700);
    fillLight.position.set(-140, -90, -100);
    scene.add(fillLight);

    // Cosmic Starfield
    const starCount = 800;
    const starGeo = new THREE.BufferGeometry();
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPositions[i * 3] = (Math.random() - 0.5) * 1400;
      starPositions[i * 3 + 1] = (Math.random() - 0.5) * 1400;
      starPositions[i * 3 + 2] = (Math.random() - 0.5) * 1400;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0x94a3b8,
      size: 1.3,
      transparent: true,
      opacity: 0.45,
      sizeAttenuation: true,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    const graphGroup = new THREE.Group();
    const edgeGroup = new THREE.Group();
    scene.add(edgeGroup);
    scene.add(graphGroup);

    // Single shared unit sphere geometry for all nodes (saves GPU memory)
    const sharedSphereGeo = new THREE.SphereGeometry(1, 20, 20);
    const glowTexture = createGlowTexture();

    const st = stateRef.current;
    st.scene = scene;
    st.camera = camera;
    st.renderer = renderer;
    st.labelRenderer = labelRenderer;
    st.controls = controls;
    st.stars = stars;
    st.sharedSphereGeo = sharedSphereGeo;
    st.glowTexture = glowTexture;
    st.graphGroup = graphGroup;
    st.edgeGroup = edgeGroup;

    // Throttled Raycasting for smooth performance on large vaults
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2(-999, -999);
    let pointerDownPos = { x: 0, y: 0 };
    let lastRaycastTime = 0;
    const meshesCache = [];

    const onPointerMove = (e) => {
      const now = performance.now();
      if (now - lastRaycastTime < 28) return;
      lastRaycastTime = now;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      meshesCache.length = 0;
      for (let i = 0; i < st.nodeArray.length; i++) {
        meshesCache.push(st.nodeArray[i].mesh);
      }
      const hits = raycaster.intersectObjects(meshesCache, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.nodeId;
        renderer.domElement.style.cursor = 'pointer';
        if (st.hoveredId !== hitId) {
          callbacksRef.current.onHoverNode?.(hitId);
        }
      } else {
        renderer.domElement.style.cursor = 'grab';
        if (st.hoveredId !== null) {
          callbacksRef.current.onHoverNode?.(null);
        }
      }
    };

    const onPointerDown = (e) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
      st.flyTarget = null;
    };

    const onPointerUp = (e) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 5) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      meshesCache.length = 0;
      for (let i = 0; i < st.nodeArray.length; i++) {
        meshesCache.push(st.nodeArray[i].mesh);
      }
      const hits = raycaster.intersectObjects(meshesCache, false);
      if (hits.length > 0) {
        callbacksRef.current.onSelectNode?.(hits[0].object.userData.nodeId);
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      labelRenderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    const clock = new THREE.Clock();
    const tempScale = new THREE.Vector3();

    const tick = () => {
      rafId = requestAnimationFrame(tick);
      const elapsed = clock.getElapsedTime();

      if (st.stars.visible) {
        st.stars.rotation.y = elapsed * 0.01;
      }

      const items = st.nodeArray;
      const n = items.length;

      // Auto-cooling physics: sleeps when settled so CPU usage drops to ~0%
      if (n > 0 && st.physicsAlpha > 0.008) {
        const repulsion = 1800 * st.physicsAlpha;
        const springLen = 58;
        const springK = 0.014 * st.physicsAlpha;
        const centerGravity = 0.005 * st.physicsAlpha;
        const damping = 0.84;

        // Stride repulsion for very large vaults (>220 nodes) to stay 60fps
        const stride = n > 220 ? Math.ceil(n / 180) : 1;
        const strideOffset = stride > 1 ? Math.floor(Math.random() * stride) : 0;

        for (let i = 0; i < n; i++) {
          const a = items[i];
          a.vel.addScaledVector(a.pos, -centerGravity);

          for (let j = i + 1 + strideOffset; j < n; j += stride) {
            const b = items[j];
            const dx = a.pos.x - b.pos.x;
            const dy = a.pos.y - b.pos.y;
            const dz = a.pos.z - b.pos.z;
            const distSq = dx * dx + dy * dy + dz * dz + 16;
            const force = (repulsion * stride) / distSq;
            const invDist = 1 / Math.sqrt(distSq);
            const fx = dx * invDist * force;
            const fy = dy * invDist * force;
            const fz = dz * invDist * force;

            a.vel.x += fx;
            a.vel.y += fy;
            a.vel.z += fz;
            b.vel.x -= fx;
            b.vel.y -= fy;
            b.vel.z -= fz;
          }
        }

        for (let eIdx = 0; eIdx < st.edges.length; eIdx++) {
          const edge = st.edges[eIdx];
          const a = edge.sourceItem;
          const b = edge.targetItem;
          const dx = b.pos.x - a.pos.x;
          const dy = b.pos.y - a.pos.y;
          const dz = b.pos.z - a.pos.z;
          const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
          const diff = (dist - springLen) * springK;
          const fx = (dx / dist) * diff;
          const fy = (dy / dist) * diff;
          const fz = (dz / dist) * diff;

          a.vel.x += fx;
          a.vel.y += fy;
          a.vel.z += fz;
          b.vel.x -= fx;
          b.vel.y -= fy;
          b.vel.z -= fz;
        }

        for (let i = 0; i < n; i++) {
          const item = items[i];
          item.vel.multiplyScalar(damping);
          item.vel.clampLength(0, 4.5);
          item.pos.add(item.vel);
          item.mesh.position.copy(item.pos);
        }

        // Update single LineSegments buffer for all edges (1 draw call!)
        if (st.edgeSegments) {
          const posAttr = st.edgeSegments.geometry.attributes.position;
          const arr = posAttr.array;
          for (let i = 0; i < st.edges.length; i++) {
            const e = st.edges[i];
            const base = i * 6;
            arr[base] = e.sourceItem.pos.x;
            arr[base + 1] = e.sourceItem.pos.y;
            arr[base + 2] = e.sourceItem.pos.z;
            arr[base + 3] = e.targetItem.pos.x;
            arr[base + 4] = e.targetItem.pos.y;
            arr[base + 5] = e.targetItem.pos.z;
          }
          posAttr.needsUpdate = true;
        }

        st.physicsAlpha *= 0.986;
      }

      // Smooth node scale animation
      const sizeScale = st.appearance.nodeSizeScale || 1.0;
      for (let i = 0; i < n; i++) {
        const item = items[i];
        const isFocus = item.node.id === st.selectedId || item.node.id === st.hoveredId;
        const r = item.baseRadius * sizeScale * (isFocus ? 1.42 + Math.sin(elapsed * 4) * 0.07 : 1);
        tempScale.set(r, r, r);
        item.mesh.scale.lerp(tempScale, 0.16);
      }

      if (st.flyTarget) {
        camera.position.lerp(st.flyTarget.camPos, 0.065);
        controls.target.lerp(st.flyTarget.lookAt, 0.085);
        if (
          camera.position.distanceTo(st.flyTarget.camPos) < 0.8 &&
          controls.target.distanceTo(st.flyTarget.lookAt) < 0.5
        ) {
          st.flyTarget = null;
        }
      }

      controls.autoRotate = st.autoRotate && !st.hoveredId && !st.flyTarget;
      controls.autoRotateSpeed = 0.65;
      controls.update();

      renderer.render(scene, camera);
      labelRenderer.render(scene, camera);
    };

    tick();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      sharedSphereGeo.dispose();
      glowTexture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      if (labelRenderer.domElement.parentNode === container) {
        container.removeChild(labelRenderer.domElement);
      }
    };
  }, []);

  // Sync Graph Nodes & Single-Draw-Call LineSegments
  useEffect(() => {
    const st = stateRef.current;
    if (!st.graphGroup || !graph) return;

    const incomingIds = new Set(graph.nodes.map((n) => n.id));

    for (const [id, item] of st.nodeMap.entries()) {
      if (!incomingIds.has(id)) {
        item.mesh.remove(item.labelObj);
        if (item.labelEl.parentNode) item.labelEl.parentNode.removeChild(item.labelEl);
        st.graphGroup.remove(item.mesh);
        item.mesh.material.dispose();
        item.sprite.material.dispose();
        st.nodeMap.delete(id);
      }
    }

    for (const node of graph.nodes) {
      const baseRadius = Math.min(8.5, 3.2 + Math.sqrt(node.degree + 1) * 1.15);
      const existing = st.nodeMap.get(node.id);

      if (existing) {
        existing.node = node;
        existing.baseRadius = baseRadius;
        existing.labelEl.textContent = node.title;
      } else {
        const mat = new THREE.MeshStandardMaterial({
          color: 0x8b5cf6,
          emissive: 0x8b5cf6,
          emissiveIntensity: 0.55,
          roughness: 0.22,
          metalness: 0.15,
          transparent: true,
          opacity: 0.95,
        });
        const mesh = new THREE.Mesh(st.sharedSphereGeo, mat);
        mesh.userData.nodeId = node.id;

        const spriteMat = new THREE.SpriteMaterial({
          map: st.glowTexture,
          color: 0x8b5cf6,
          transparent: true,
          opacity: 0.45,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const sprite = new THREE.Sprite(spriteMat);
        sprite.scale.set(4.4, 4.4, 1);
        mesh.add(sprite);

        const labelEl = document.createElement('div');
        labelEl.className = 'node-label';
        labelEl.textContent = node.title;
        labelEl.addEventListener('mouseenter', (e) => {
          e.stopPropagation();
          callbacksRef.current.onHoverNode?.(node.id);
        });
        labelEl.addEventListener('mouseleave', (e) => {
          e.stopPropagation();
          callbacksRef.current.onHoverNode?.(null);
        });
        labelEl.addEventListener('click', (e) => {
          e.stopPropagation();
          callbacksRef.current.onSelectNode?.(node.id);
        });

        const labelObj = new CSS2DObject(labelEl);
        labelObj.position.set(0, -1.5, 0);
        mesh.add(labelObj);

        const angle = Math.random() * Math.PI * 2;
        const spread = 35 + Math.random() * 65;
        const pos = new THREE.Vector3(
          Math.cos(angle) * spread,
          (Math.random() - 0.5) * 80,
          Math.sin(angle) * spread
        );
        mesh.position.copy(pos);
        mesh.scale.set(baseRadius, baseRadius, baseRadius);
        st.graphGroup.add(mesh);

        st.nodeMap.set(node.id, {
          node,
          baseRadius,
          mesh,
          sprite,
          labelObj,
          labelEl,
          pos,
          vel: new THREE.Vector3(),
        });
      }
    }

    st.nodeArray = [...st.nodeMap.values()];

    // Sort top degree nodes for label capping on larger vaults (>45 nodes)
    const sortedByDegree = [...st.nodeArray].sort((a, b) => b.node.degree - a.node.degree);
    const topLabelSet = new Set(sortedByDegree.slice(0, 40).map((i) => i.node.id));
    st.topLabelSet = topLabelSet;

    // Rebuild single LineSegments geometry for all edges
    if (st.edgeSegments) {
      st.edgeGroup.remove(st.edgeSegments);
      st.edgeSegments.geometry.dispose();
      st.edgeSegments.material.dispose();
      st.edgeSegments = null;
    }

    st.edges = [];
    st.neighborMap = new Map();

    for (const link of graph.links) {
      const sourceItem = st.nodeMap.get(link.source);
      const targetItem = st.nodeMap.get(link.target);
      if (!sourceItem || !targetItem) continue;

      if (!st.neighborMap.has(link.source)) st.neighborMap.set(link.source, new Set());
      if (!st.neighborMap.has(link.target)) st.neighborMap.set(link.target, new Set());
      st.neighborMap.get(link.source).add(link.target);
      st.neighborMap.get(link.target).add(link.source);

      st.edges.push({ source: link.source, target: link.target, sourceItem, targetItem });
    }

    if (st.edges.length > 0) {
      const lineGeo = new THREE.BufferGeometry();
      const positions = new Float32Array(st.edges.length * 6);
      const colors = new Float32Array(st.edges.length * 6);
      for (let i = 0; i < st.edges.length; i++) {
        const e = st.edges[i];
        const base = i * 6;
        positions[base] = e.sourceItem.pos.x;
        positions[base + 1] = e.sourceItem.pos.y;
        positions[base + 2] = e.sourceItem.pos.z;
        positions[base + 3] = e.targetItem.pos.x;
        positions[base + 4] = e.targetItem.pos.y;
        positions[base + 5] = e.targetItem.pos.z;
      }
      lineGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      lineGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      const lineMat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.75,
      });
      st.edgeSegments = new THREE.LineSegments(lineGeo, lineMat);
      st.edgeGroup.add(st.edgeSegments);
    }

    // Reheat physics gently when graph updates
    st.physicsAlpha = 0.85;
  }, [graph]);

  // Apply Hover / Selection / Filter / Appearance Updates
  useEffect(() => {
    const st = stateRef.current;
    st.selectedId = selectedNodeId;
    st.hoveredId = hoveredNodeId;
    st.matchedIds = matchedIds;
    st.showLabels = showLabels;
    st.autoRotate = autoRotate;
    st.appearance = appearance || DEFAULT_APPEARANCE;

    if (st.scene?.fog) {
      st.scene.fog.color.set(st.appearance.bgColor);
    }
    if (st.stars) {
      st.stars.visible = st.appearance.showStars;
    }

    const focusId = hoveredNodeId || selectedNodeId;
    const neighbors = focusId ? st.neighborMap.get(focusId) || new Set() : null;
    const hasFilter = matchedIds && matchedIds.size > 0;
    const manyNodes = st.nodeArray.length > 45;

    for (let i = 0; i < st.nodeArray.length; i++) {
      const item = st.nodeArray[i];
      const id = item.node.id;
      const isSelected = id === selectedNodeId;
      const isHovered = id === hoveredNodeId;
      const isNeighbor = neighbors ? neighbors.has(id) : false;
      const passesFilter = !hasFilter || matchedIds.has(id);

      let colorHex = st.appearance.customNodeColor;
      if (st.appearance.nodeColorMode === 'folder') {
        colorHex = getFolderColor(item.node.folder, graph.folders);
      } else if (st.appearance.nodeColorMode === 'degree') {
        colorHex = getDegreeColor(item.node.degree);
      }

      item.mesh.material.color.set(colorHex);
      item.mesh.material.emissive.set(colorHex);
      item.sprite.material.color.set(colorHex);

      let isDimmed = false;
      if (focusId) {
        isDimmed = !(isSelected || isHovered || isNeighbor);
      } else if (hasFilter) {
        isDimmed = !passesFilter;
      }

      item.mesh.material.opacity = isDimmed ? 0.14 : 0.96;
      item.mesh.material.emissiveIntensity = isHovered || isSelected ? 1.15 : isNeighbor ? 0.78 : 0.52;
      item.sprite.material.opacity = isDimmed
        ? 0.04
        : isHovered || isSelected
        ? Math.min(1, st.appearance.nodeGlow * 1.7)
        : st.appearance.nodeGlow;

      const allowLabelByCap = !manyNodes || st.topLabelSet?.has(id);
      const shouldShowLabel =
        isHovered || isSelected || isNeighbor || (showLabels && (allowLabelByCap || (hasFilter && passesFilter)));

      item.labelEl.style.display = shouldShowLabel ? 'block' : 'none';
      item.labelEl.style.fontSize = `${st.appearance.labelSize || 11.5}px`;
      item.labelEl.classList.toggle('is-hovered', isHovered);
      item.labelEl.classList.toggle('is-selected', isSelected);
      item.labelEl.classList.toggle('is-neighbor', isNeighbor && !isHovered && !isSelected);
      item.labelEl.classList.toggle('is-dimmed', isDimmed);
    }

    // Update vertex colors on the single LineSegments mesh
    if (st.edgeSegments && st.edges.length > 0) {
      const baseColor = new THREE.Color(st.appearance.edgeColor || '#64748b');
      const activeColor = new THREE.Color('#22d3ee');
      const filterColor = new THREE.Color('#a78bfa');
      const dimColor = new THREE.Color(st.appearance.bgColor || '#05070e').lerp(baseColor, 0.15);

      const colorAttr = st.edgeSegments.geometry.attributes.color;
      const arr = colorAttr.array;

      for (let i = 0; i < st.edges.length; i++) {
        const edge = st.edges[i];
        const connectedToFocus = focusId && (edge.source === focusId || edge.target === focusId);
        const passesFilter = !hasFilter || (matchedIds.has(edge.source) && matchedIds.has(edge.target));

        let c = baseColor;
        if (focusId) {
          c = connectedToFocus ? activeColor : dimColor;
        } else if (hasFilter) {
          c = passesFilter ? filterColor : dimColor;
        }

        const base = i * 6;
        arr[base] = c.r;
        arr[base + 1] = c.g;
        arr[base + 2] = c.b;
        arr[base + 3] = c.r;
        arr[base + 4] = c.g;
        arr[base + 5] = c.b;
      }
      colorAttr.needsUpdate = true;
      st.edgeSegments.material.opacity = focusId ? 0.92 : st.appearance.edgeOpacity ?? 0.3;
    }
  }, [selectedNodeId, hoveredNodeId, matchedIds, showLabels, autoRotate, appearance, graph]);

  useEffect(() => {
    const st = stateRef.current;
    if (!selectedNodeId || !st.camera || !st.controls) return;
    const item = st.nodeMap.get(selectedNodeId);
    if (!item) return;

    const dir = st.camera.position.clone().sub(item.pos).normalize();
    if (dir.lengthSq() < 0.001) dir.set(0, 0.3, 1).normalize();
    const camPos = item.pos.clone().addScaledVector(dir, 72);
    st.flyTarget = {
      camPos,
      lookAt: item.pos.clone(),
    };
  }, [selectedNodeId]);

  useEffect(() => {
    const st = stateRef.current;
    if (!cameraCommand || !st.camera || !st.controls) return;
    if (cameraCommand.type === 'reset') {
      st.flyTarget = {
        camPos: new THREE.Vector3(0, 60, 230),
        lookAt: new THREE.Vector3(0, 0, 0),
      };
    }
  }, [cameraCommand]);

  return <div ref={containerRef} className="graph-stage" />;
}
