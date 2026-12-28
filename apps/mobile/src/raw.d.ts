// The core's seller catalogs are typed through a price lookup; this app loads none of them.
declare module '*?raw' {
  const text: string;
  export default text;
}
