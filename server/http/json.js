// JSON in and out of the server's own endpoints.
export function sendJson(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json', ...headers });
  res.end(JSON.stringify(body));
}

// The request's body as text, or null when it is longer than `limit` characters. `onTooLong` answers the request then:
// it has to run before the reading stops, since stopping closes the connection.
export async function readBody(req, limit, onTooLong) {
  req.setEncoding('utf8'); // a letter of several bytes may come in two pieces
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > limit) {
      onTooLong();
      return null;
    }
  }
  return body;
}

// An endpoint that throws answers 500, and the server carries on.
export function answerFailure(res, label, error) {
  console.error(`${label} error:`, error.message);
  if (res.headersSent) return;
  res.writeHead(500);
  res.end('{}');
}
