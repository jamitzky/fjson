declare module '*.mjs' {
  export const referenceCatalog: {
    handbook: string;
    entries: Entry[];
    operators: Entry[];
    syntax: Entry[];
  };
  interface Entry {
    id?: string;
    symbol?: string;
    library: string;
    desc?: string;
    fn?: string;
    example: string;
    href: string;
    verified?: boolean;
  }
  export function syntaxTree(source: string, nice: boolean): unknown;
  export function transform(text: string, nice: boolean, convert: boolean): string;
}
