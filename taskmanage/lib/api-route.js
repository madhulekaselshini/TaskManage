export function withJsonErrorHandling(handler) {
  return async function handleApiRequest(...args) {
    try {
      return await handler(...args);
    } catch (error) {
      console.error("API route failed.", error);
      return Response.json(
        { error: "We couldn't complete that request. Please wait a moment." },
        { status: 500 },
      );
    }
  };
}
