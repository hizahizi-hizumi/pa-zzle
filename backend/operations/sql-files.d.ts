declare module "*.sql?raw" {
  const sql: string;
  // biome-ignore lint/style/noDefaultExport: Vite が、読み込んだ文字列を default で渡す。
  export default sql;
}
