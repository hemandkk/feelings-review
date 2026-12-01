export async function GET(request: Request) {
  request.headers.get('user-agent');

  return Response.json({
    status: 'ok',
    service: 'devpulse',
  });
}
