/**
 * Generic OpenAI-to-Z.ai Proxy (No Streaming)
 * Routes OpenAI-formatted requests to the Z.ai Anthropic API endpoint.
 * * IMPORTANT: Set 'ZAI_API_KEY' in your Worker's Environment Variables.
 */

// Note: The Z.ai endpoint structure matches the Anthropic Messages API
const ZAI_ANTHROPIC_URL = 'https://api.z.ai/api/anthropic/v1/messages';
const DEFAULT_MODEL = 'glm-4.6'; // A typical default model for Z.ai

export default {
  async fetch(request, env, ctx) {
    // 1. CORS Preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-api-key', // Added x-api-key
        },
      });
    }

    const url = new URL(request.url);

    // 2. Validate Endpoint & Method
    if (!url.pathname.endsWith('/chat/completions')) {
      return new Response(JSON.stringify({ 
        error: { message: 'Not found', type: 'invalid_request_error', param: null, code: '404' } 
      }), { status: 404, headers: { 'Content-Type': 'application/json' } });
    }
    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ 
        error: { message: 'Method not allowed', type: 'invalid_request_error', param: null, code: '405' } 
      }), { status: 405, headers: { 'Content-Type': 'application/json' } });
    }

    try {
      // 3. Validate API Key
      if (!env.ZAI_API_KEY) {
        throw new Error('ZAI_API_KEY is not set in environment variables.');
      }

      const openaiBody = await request.json();

      // 4. Transform Messages (OpenAI -> Anthropic/Z.ai)
      let systemPrompt = undefined;
      const anthropicMessages = [];

      if (openaiBody.messages) {
        for (const msg of openaiBody.messages) {
          if (msg.role === 'system') {
            // Extract system messages to the top-level 'system' field
            systemPrompt = systemPrompt ? `${systemPrompt}\n\n${msg.content}` : msg.content;
          } else {
            // Map user/assistant roles
            anthropicMessages.push({
              role: msg.role === 'assistant' ? 'assistant' : 'user',
              content: msg.content
            });
          }
        }
      }

      // 5. Build Z.ai Request
      const anthropicBody = {
        model: openaiBody.model || DEFAULT_MODEL,
        messages: anthropicMessages,
        system: systemPrompt, // Use the extracted system prompt
        max_tokens: openaiBody.max_tokens || 4096,
        temperature: openaiBody.temperature,
        top_p: openaiBody.top_p,
        stream: false // Enforced non-streaming
      };

      // 6. Send to Z.ai
      const upstreamResponse = await fetch(ZAI_ANTHROPIC_URL, {
        method: 'POST',
        headers: {
          // Z.ai uses x-api-key for authentication
          'x-api-key': env.ZAI_API_KEY, 
          'anthropic-version': '2023-06-01', // Mimic Anthropic version
          'Content-Type': 'application/json',
          'User-Agent': 'cloudflare-zai-proxy/1.0',
        },
        body: JSON.stringify(anthropicBody),
      });

      // 7. Handle Upstream Errors
      if (!upstreamResponse.ok) {
        const errorText = await upstreamResponse.text();
        let errorObj = { message: errorText };
        try {
           const parsed = JSON.parse(errorText);
           errorObj = parsed.error || { message: errorText };
        } catch(e) {}

        return new Response(JSON.stringify({ 
          error: { 
            message: errorObj.message, 
            type: errorObj.type || 'api_error', 
            param: null, 
            code: upstreamResponse.status.toString() 
          } 
        }), {
          status: upstreamResponse.status,
          headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
        });
      }

      // 8. Parse Success Response
      const anthropicData = await upstreamResponse.json();

      // 9. Map Stop Reason
      let finishReason = 'stop';
      if (anthropicData.stop_reason === 'max_tokens') finishReason = 'length';
      if (anthropicData.stop_reason === 'end_turn') finishReason = 'stop'; 

      // 10. Construct Strict OpenAI JSON Response
      const openaiResponse = {
        id: `chatcmpl-${anthropicData.id || crypto.randomUUID()}`,
        object: 'chat.completion',
        created: Math.floor(Date.now() / 1000),
        model: anthropicData.model || openaiBody.model || DEFAULT_MODEL,
        choices: [{
          index: 0,
          message: {
            role: 'assistant',
            content: anthropicData.content?.[0]?.text || ''
          },
          finish_reason: finishReason
        }],
        usage: {
          prompt_tokens: anthropicData.usage?.input_tokens || 0,
          completion_tokens: anthropicData.usage?.output_tokens || 0,
          total_tokens: (anthropicData.usage?.input_tokens || 0) + (anthropicData.usage?.output_tokens || 0)
        }
      };

      return new Response(JSON.stringify(openaiResponse), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
        },
      });

    } catch (error) {
      return new Response(JSON.stringify({ 
        error: { 
          message: error.message || 'Internal Proxy Error', 
          type: 'internal_server_error', 
          code: '500' 
        } 
      }), {
        status: 500,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
      });
    }
  },
};
