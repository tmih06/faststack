export interface GreetingInput {
  name: string;
  shout?: boolean;
}

export function greeting(input: GreetingInput): string {
  const name = input.name.trim() || "world";
  const message = `Hello, ${name}!`;

  return input.shout === true ? message.toUpperCase() : message;
}
