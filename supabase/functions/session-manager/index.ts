Deno.serve(async (req) => {
    const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
        'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, PUT, DELETE, PATCH',
        'Access-Control-Max-Age': '86400',
        'Access-Control-Allow-Credentials': 'false'
    };

    if (req.method === 'OPTIONS') {
        return new Response(null, { status: 200, headers: corsHeaders });
    }

    try {
        const { action, sessionId, userId, sessionName, urls } = await req.json();

        console.log('Session management request:', { action, sessionId, userId, sessionName, urlsCount: urls?.length });

        const supabaseUrl = Deno.env.get('SUPABASE_URL');
        const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

        if (!supabaseUrl || !serviceRoleKey) {
            throw new Error('Supabase configuration missing');
        }

        let result = { data: null };

        switch (action) {
            case 'create':
                // Create new processing session
                if (!userId) {
                    throw new Error('User ID is required for creating session');
                }

                const sessionData = {
                    user_id: userId,
                    session_name: sessionName || `Session ${new Date().toLocaleDateString()}`,
                    urls_count: urls ? urls.length : 0,
                    status: 'created',
                    processing_started_at: new Date().toISOString(),
                    created_at: new Date().toISOString()
                };

                const createResponse = await fetch(`${supabaseUrl}/rest/v1/processing_sessions`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${serviceRoleKey}`,
                        'apikey': serviceRoleKey,
                        'Content-Type': 'application/json',
                        'Prefer': 'return=representation'
                    },
                    body: JSON.stringify(sessionData)
                });

                if (!createResponse.ok) {
                    const errorText = await createResponse.text();
                    throw new Error(`Failed to create session: ${errorText}`);
                }

                const newSession = await createResponse.json();
                result.data = newSession[0];
                console.log('Session created successfully:', result.data.id);
                break;

            case 'get':
                // Get session by ID
                if (!sessionId) {
                    throw new Error('Session ID is required for get action');
                }

                const getResponse = await fetch(
                    `${supabaseUrl}/rest/v1/processing_sessions?id=eq.${sessionId}&select=*`,
                    {
                        headers: {
                            'Authorization': `Bearer ${serviceRoleKey}`,
                            'apikey': serviceRoleKey
                        }
                    }
                );

                if (!getResponse.ok) {
                    throw new Error('Failed to fetch session');
                }

                const sessions = await getResponse.json();
                if (sessions.length === 0) {
                    throw new Error('Session not found');
                }

                result.data = sessions[0];
                break;

            case 'list':
                // List user sessions
                if (!userId) {
                    throw new Error('User ID is required for list action');
                }

                const listResponse = await fetch(
                    `${supabaseUrl}/rest/v1/processing_sessions?user_id=eq.${userId}&select=*&order=created_at.desc&limit=20`,
                    {
                        headers: {
                            'Authorization': `Bearer ${serviceRoleKey}`,
                            'apikey': serviceRoleKey
                        }
                    }
                );

                if (!listResponse.ok) {
                    throw new Error('Failed to fetch sessions');
                }

                const userSessions = await listResponse.json();
                result.data = userSessions;
                break;

            case 'update':
                // Update session status
                if (!sessionId) {
                    throw new Error('Session ID is required for update action');
                }

                const { status, ...updateData } = req.body || {};
                const updates = {
                    ...updateData,
                    updated_at: new Date().toISOString()
                };

                if (status) {
                    updates.status = status;
                }

                const updateResponse = await fetch(
                    `${supabaseUrl}/rest/v1/processing_sessions?id=eq.${sessionId}`,
                    {
                        method: 'PATCH',
                        headers: {
                            'Authorization': `Bearer ${serviceRoleKey}`,
                            'apikey': serviceRoleKey,
                            'Content-Type': 'application/json',
                            'Prefer': 'return=representation'
                        },
                        body: JSON.stringify(updates)
                    }
                );

                if (!updateResponse.ok) {
                    const errorText = await updateResponse.text();
                    throw new Error(`Failed to update session: ${errorText}`);
                }

                const updatedSession = await updateResponse.json();
                result.data = updatedSession[0];
                break;

            case 'delete':
                // Delete session and related data
                if (!sessionId) {
                    throw new Error('Session ID is required for delete action');
                }

                // Delete generated articles first
                await fetch(
                    `${supabaseUrl}/rest/v1/generated_articles?session_id=eq.${sessionId}`,
                    {
                        method: 'DELETE',
                        headers: {
                            'Authorization': `Bearer ${serviceRoleKey}`,
                            'apikey': serviceRoleKey
                        }
                    }
                );

                // Delete session
                const deleteResponse = await fetch(
                    `${supabaseUrl}/rest/v1/processing_sessions?id=eq.${sessionId}`,
                    {
                        method: 'DELETE',
                        headers: {
                            'Authorization': `Bearer ${serviceRoleKey}`,
                            'apikey': serviceRoleKey
                        }
                    }
                );

                if (!deleteResponse.ok) {
                    throw new Error('Failed to delete session');
                }

                result.data = { deleted: true, sessionId };
                console.log('Session deleted successfully:', sessionId);
                break;

            default:
                throw new Error(`Unknown action: ${action}`);
        }

        return new Response(JSON.stringify(result), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });

    } catch (error) {
        console.error('Session management error:', error);

        const errorResponse = {
            error: {
                code: 'SESSION_MANAGEMENT_FAILED',
                message: error.message
            }
        };

        return new Response(JSON.stringify(errorResponse), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }
});