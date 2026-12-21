export function blocksToText(json: string | null): string {
  if (!json) return "";

  const read = (node: any): string => {
    if (!node) return "";
    if (typeof node === "string") return node;
    if (Array.isArray(node)) return node.map(read).join("");
    if (node.type === "tableContent")
      return node.rows.map((r: any) => r.cells.map(read).join(" | ")).join("\n");
    return node.text ?? read(node.content);
  };

  // goes through every block, including nested ones
  const walk = (blocks: any[]): string[] =>
    blocks.flatMap((b) => {
      const text = read(b.content);
      const prefix = b.type === "heading" ? "#".repeat(b.props?.level ?? 1) + " " : "";
      return [text && prefix + text, ...walk(b.children ?? [])];
    });

  return walk(JSON.parse(json)).filter(Boolean).join("\n\n");
}
