import { ChromaClient } from 'chromadb';

function parseChromaUrl(rawUrl: string): { ssl: boolean; host: string; port: number } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`Invalid CHROMA_URL "${rawUrl}". Expected an HTTP/HTTPS URL such as http://localhost:8000.`);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Invalid CHROMA_URL protocol "${parsed.protocol}". Expected http: or https:.`);
  }

  return {
    ssl: parsed.protocol === 'https:',
    host: parsed.hostname,
    port: Number(parsed.port || (parsed.protocol === 'https:' ? 443 : 80)),
  };
}

export const chroma = new ChromaClient(parseChromaUrl(process.env.CHROMA_URL || 'http://localhost:8000'));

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
