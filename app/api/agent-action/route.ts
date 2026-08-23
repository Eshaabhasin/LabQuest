import { NextRequest, NextResponse } from 'next/server';
import { AgoraClient, Area } from 'agora-agents';
import { RtcTokenBuilder, RtcRole } from 'agora-token';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { agentId, text, channelName } = body;

    if (!agentId || !text) {
      return NextResponse.json(
        { error: 'agentId and text are required' },
        { status: 400 }
      );
    }

    const appId = requireEnv('NEXT_PUBLIC_AGORA_APP_ID');
    const appCertificate = requireEnv('NEXT_AGORA_APP_CERTIFICATE');

    // Generate a valid ConvoAI REST API token
    const expirationTime = Math.floor(Date.now() / 1000) + 3600;
    const token = RtcTokenBuilder.buildTokenWithRtm(
      appId,
      appCertificate,
      channelName || 'think',
      '0', // Account '0' used for administrative/REST actions
      RtcRole.PUBLISHER,
      expirationTime,
      expirationTime
    );

    const client = new AgoraClient({
      area: Area.US,
      appId,
      appCertificate,
    });

    await client.agentManagement.agentThink(
      {
        appid: appId,
        agentId: agentId,
        text: text,
        on_listening_action: 'inject',
        on_thinking_action: 'interrupt',
        on_speaking_action: 'interrupt',
        interruptable: true,
      },
      {
        headers: {
          Authorization: `agora token=${token}`,
        },
      }
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error in agent-action API route:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'Failed to send action to agent',
      },
      { status: 500 }
    );
  }
}
