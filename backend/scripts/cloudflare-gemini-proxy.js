export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    
    // Target Google's Generative Language API
    // The path and query params will be preserved
    // Example: https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=...
    const targetUrl = new URL('https://generativelanguage.googleapis.com' + url.pathname + url.search);
    
    // Create a new request with the same method, headers, and body
    const newRequest = new Request(targetUrl, {
      method: request.method,
      headers: request.headers,
      body: request.body
    });

    // Determine the origin for CORS
    const origin = request.headers.get('Origin') || '*';

    // Fetch from Google
    const response = await fetch(newRequest);

    // Create a new response to modify headers (CORS)
    const newResponse = new Response(response.body, response);
    
    // Add CORS headers to allow requests from your backend/frontend
    newResponse.headers.set('Access-Control-Allow-Origin', origin);
    newResponse.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    newResponse.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    return newResponse;
  }
};
