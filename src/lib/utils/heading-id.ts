/** Turns a heading into an address for its section, such as "Key Features" to "key-features" */
export function headingId(text: string) {
  return text
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
