import { ChromaClient } from 'chromadb';

const chromaUrl = new URL(process.env.CHROMA_URL || 'http://localhost:8000');

export const chroma = new ChromaClient({
  ssl: chromaUrl.protocol === 'https:',
  host: chromaUrl.hostname,
  port: Number(chromaUrl.port || (chromaUrl.protocol === 'https:' ? 443 : 80)),
});

export const COLLECTION_NAME = 'lexilens_documents';

export async function getCollection() {
  return await chroma.getOrCreateCollection({
    name: COLLECTION_NAME,
    metadata: { 'hnsw:space': 'cosine' },
    embeddingFunction: {
      generate: async (texts: string[]) => texts.map(() => new Array(384).fill(0)),
    } as any,
  });
}

export async function deleteDocumentEmbeddings(documentId: string): Promise<void> {
  try {
    const collection = await getCollection();
    await collection.delete({ where: { documentId } });
  } catch (err) {
    console.warn(`Failed to delete embeddings for ${documentId} (ChromaDB may be unavailable):`, err);
  }
}
