/** Module replacement for a lazy page: provides both the named and the default export. */
export function pageStub(name: string) {
  const Stub = () => <h1>{name}</h1>;
  return { [name]: Stub, default: Stub };
}
