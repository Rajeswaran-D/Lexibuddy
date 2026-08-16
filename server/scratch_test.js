// Native fetch is available

async function test() {
  console.log("Embedding...");
  const resEmbed = await fetch('http://localhost:3001/api/rag/embed', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ documentId: "test-doc-123", content: "The mitochondria is the powerhouse of the cell. Embeddings are vector representations of text." })
  });
  console.log("Embed status:", resEmbed.status);
  console.log("Embed body:", await resEmbed.text());

  console.log("Querying...");
  const resQuery = await fetch('http://localhost:3001/api/rag/query', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ documentId: "test-doc-123", query: "explain about the embedding" })
  });
  console.log("Query status:", resQuery.status);
  console.log("Query body:", await resQuery.text());
}

test();
