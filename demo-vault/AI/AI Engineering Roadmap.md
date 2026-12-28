---
title: AI Engineering Roadmap
tags: [ai, llm, agents, rag]
---

# 🤖 AI Engineering Roadmap

Catatan ini merangkum arsitektur modern untuk membangun sistem AI yang *reliable* dan *scalable*.

## Pilar Utama
- **Retrieval-Augmented Generation (RAG)**: Menggabungkan vector search dengan [[Second Brain Hub]] untuk konteks yang akurat.
- **Agentic Workflows**: Tool calling, memory, dan perencanaan multi-langkah.
- **Evaluation & Observability**: Mengukur latency, halusinasi, dan kualitas output.

## Hubungan Teknis
Sistem AI modern sering membutuhkan antarmuka visual yang intuitif seperti [[3D WebGL & Three.js]] serta fondasi backend yang solid di [[Software Architecture]].

```ts
interface AgentStep {
  thought: string;
  action: string;
  observation: string;
}
```

- [x] Setup Knowledge Graph
- [x] Real-time Markdown Sync
- [ ] Semantic Vector Clustering
