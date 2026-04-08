import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import OpenAI from 'openai';
import { ALL_DIAGNOSES, GameCase, DifferentialCategory } from '@/types';

// Initialize OpenAI client with Baseten inference endpoint
const client = new OpenAI({
  apiKey: '52hEVKKE.KgInA6B3FxUNeFrmikh1mfxiWbWshu8Z',
  baseURL: 'https://inference.baseten.co/v1',
});

// Model configuration
const MODEL = 'deepseek-ai/DeepSeek-V3-0324';

// Zod schema for input validation
const requestSchema = z.object({
  targetDiagnosis: z.string().refine(
    (val) => ALL_DIAGNOSES.includes(val),
    {
      message: 'Invalid diagnosis. Must be one of the valid diagnoses.',
    }
  ),
});

export async function POST(request: NextRequest) {
  try {
    // Parse and validate request body
    const body = await request.json();
    const validationResult = requestSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: 'Invalid diagnosis selection', details: validationResult.error.issues },
        { status: 400 }
      );
    }

    const { targetDiagnosis } = validationResult.data;

    // Generate clinical case using OpenAI
    const systemPrompt = `You are an expert medical educator. For the diagnosis '${targetDiagnosis}', generate a comprehensive clinical case.

Output a JSON object with the following keys:
1. 'chiefComplaint' (string): A brief patient chief complaint in 1-2 sentences
2. 'hints' (array of exactly 5 strings): Progressive hints from vague to specific
3. 'differentials' (array of objects): Differential diagnoses organized by pathophysiological categories
4. 'explanation' (string): Concise clinical reasoning in markdown format

For 'hints':
- Start with general/vague symptoms that could apply to many conditions
- Progressively become more specific
- The final hint should strongly suggest the diagnosis without explicitly naming it

For 'differentials', create 3-4 categories based on the chief complaint. Each category object must have:
- 'category' (string): The pathophysiological category name (e.g., "Cardiogenic Causes", "Pulmonary Causes")
- 'description' (string): Brief 1-sentence description of this category
- 'diagnoses' (array of strings): List of specific diagnoses in this category (include the correct diagnosis in its appropriate category)

For 'explanation', provide concise clinical reasoning in markdown format explaining:
- Key distinguishing features of the correct diagnosis
- Why other differentials were less likely
- Critical clinical pearls

IMPORTANT: Return ONLY valid JSON, no markdown formatting or code blocks outside the JSON structure.`;

    const completion = await client.chat.completions.create({
      model: MODEL,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: `Generate a complete clinical case for ${targetDiagnosis} including differential diagnoses and clinical reasoning explanation.` },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.7,
      max_tokens: 2000,
    });

    const responseContent = completion.choices[0]?.message?.content;

    if (!responseContent) {
      return NextResponse.json(
        { error: 'Failed to generate case: No response from AI' },
        { status: 500 }
      );
    }

    // Parse the JSON response
    let parsedResponse: {
      chiefComplaint: string;
      hints: string[];
      differentials?: DifferentialCategory[];
      explanation?: string;
    };
    try {
      parsedResponse = JSON.parse(responseContent);
    } catch {
      console.error('Failed to parse AI response:', responseContent);
      return NextResponse.json(
        { error: 'Failed to parse AI response as JSON' },
        { status: 500 }
      );
    }

    // Validate the parsed response structure
    if (
      typeof parsedResponse.chiefComplaint !== 'string' ||
      !Array.isArray(parsedResponse.hints) ||
      parsedResponse.hints.length !== 5 ||
      !parsedResponse.hints.every((h) => typeof h === 'string')
    ) {
      console.error('Invalid response structure:', parsedResponse);
      return NextResponse.json(
        { error: 'AI response has invalid structure' },
        { status: 500 }
      );
    }

    // Validate differentials if present
    if (parsedResponse.differentials) {
      if (!Array.isArray(parsedResponse.differentials)) {
        parsedResponse.differentials = undefined;
      } else {
        parsedResponse.differentials = parsedResponse.differentials.filter(
          (cat) =>
            typeof cat.category === 'string' &&
            typeof cat.description === 'string' &&
            Array.isArray(cat.diagnoses) &&
            cat.diagnoses.every((d) => typeof d === 'string')
        );
      }
    }

    // Construct the game case
    const gameCase: GameCase = {
      targetDiagnosis,
      chiefComplaint: parsedResponse.chiefComplaint,
      hints: parsedResponse.hints,
      differentials: parsedResponse.differentials,
      explanation: parsedResponse.explanation,
    };

    return NextResponse.json(gameCase);
  } catch (error) {
    console.error('Error generating case:', error);

    if (error instanceof Error) {
      return NextResponse.json(
        { error: `Failed to generate case: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { error: 'An unexpected error occurred' },
      { status: 500 }
    );
  }
}
