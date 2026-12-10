Deno.serve(
  () =>
    new Response("Hello World", {
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    }),
);
