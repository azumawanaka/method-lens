import * as vscode from 'vscode';

export async function generateAISummary(
  methodName: string,
  methodBody: string,
): Promise<string | null> {
  try {
    const config = vscode.workspace.getConfiguration('methodLens');
    const apiKey = config.get<string>('anthropicApiKey');

    console.log('method-lens: API Key found?', !!apiKey);
    console.log('method-lens: Method name:', methodName);

    if (!apiKey) {
      vscode.window.showWarningMessage(
        'method-lens: Add your OpenRouter API key in Settings → methodLens.anthropicApiKey',
      );
      return null;
    }

    const response = await fetch(
      'https://openrouter.ai/api/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'vscode-method-lens',
          'X-Title': 'Method Lens',
        },
        body: JSON.stringify({
          model: 'nvidia/nemotron-3-super-120b-a12b:free',
          max_tokens: 200,
          messages: [
            {
              role: 'user',
              content: `You are a code documentation assistant. Analyze this JavaScript/PHP function and provide a concise 1-3 sentence summary of what it does. Be specific and technical. Do not include any markdown formatting, just plain text.

Function name: ${methodName}
Function body:
${methodBody}

Summary:`,
            },
          ],
        }),
      },
    );

    const data = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
      error?: { message: string };
    };

    console.log('method-lens: OpenRouter response:', JSON.stringify(data));

    if (data.error) {
      console.error('method-lens OpenRouter error:', data.error.message);
      return null;
    }

    return data.choices?.[0]?.message?.content?.trim() ?? null;
  } catch (err) {
    console.error('method-lens AI error:', err);
    return null;
  }
}
