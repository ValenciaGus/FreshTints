declare module "*.html?raw" {
  const file: string;
  export default file;
}
declare module "*.js?raw" {
  const code: string;
  export default code;
}
