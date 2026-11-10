export const trimInput = ({ value }: { value: unknown }): unknown =>
  typeof value === "string" ? value.trim() : value;
