/**
 * Knowledge graph data for the /graph/ island: compact PackedGraph (src/lib/graph) with a
 * build-time d3-force layout. Prerendered to /graph/graph.json. Owner: discover.
 */
import { getKnowledgeGraph } from '../../lib/graph/data';
import { packGraph } from '../../lib/graph';

export async function GET() {
  const { graph } = await getKnowledgeGraph();
  return new Response(JSON.stringify(packGraph(graph)), { headers: { 'Content-Type': 'application/json' } });
}
