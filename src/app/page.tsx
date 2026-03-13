'use client';

import * as React from 'react';
import { useReducer, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { Autocomplete } from '@/components/Autocomplete';
import { MarkdownRenderer } from '@/components/MarkdownRenderer';
import {
  GameState,
  GameAction,
  GameCase,
  MedicalSystem,
  SYSTEM_INFO,
  DIAGNOSES_BY_SYSTEM,
  ALL_DIAGNOSES,
  DifferentialCategory,
} from '@/types';
import {
  Stethoscope,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Lightbulb,
  RefreshCcw,
  Play,
  Trophy,
  HeartPulse,
  Shuffle,
  GitBranch,
  BookOpen,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { cn } from '@/lib/utils';

// Initial game state
const initialState: GameState = {
  status: 'IDLE',
  currentCase: null,
  revealedHints: 0,
  userInput: '',
  error: null,
  targetDiagnosis: null,
  selectedSystem: 'Random',
};

// Game reducer
function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'START_GAME':
      return {
        ...initialState,
        status: 'LOADING',
        selectedSystem: state.selectedSystem,
      };
    case 'SET_CASE':
      return {
        ...state,
        status: 'PLAYING',
        currentCase: action.payload,
        error: null,
      };
    case 'SET_ERROR':
      return {
        ...state,
        status: 'ERROR',
        error: action.payload,
      };
    case 'REVEAL_HINT':
      return {
        ...state,
        revealedHints: Math.min(state.revealedHints + 1, 5),
        userInput: '',
      };
    case 'CORRECT_GUESS':
      return {
        ...state,
        status: 'SUCCESS',
      };
    case 'GAME_OVER':
      return {
        ...state,
        status: 'GAME_OVER',
      };
    case 'SET_USER_INPUT':
      return {
        ...state,
        userInput: action.payload,
      };
    case 'RESET_GAME':
      return initialState;
    case 'SET_TARGET_DIAGNOSIS':
      return {
        ...state,
        targetDiagnosis: action.payload,
      };
    case 'SET_SYSTEM':
      return {
        ...state,
        selectedSystem: action.payload,
      };
    default:
      return state;
  }
}

// Differential Diagnoses Section Component
function DifferentialSection({ differentials, targetDiagnosis }: { differentials: DifferentialCategory[]; targetDiagnosis: string }) {
  const [isExpanded, setIsExpanded] = React.useState(true);

  if (!differentials || differentials.length === 0) return null;

  return (
    <div className="bg-gradient-to-br from-slate-50 to-slate-100 rounded-lg border border-slate-200 overflow-hidden">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between p-4 hover:bg-slate-100 transition-colors"
      >
        <div className="flex items-center gap-2">
          <GitBranch className="h-5 w-5 text-purple-600" />
          <h3 className="font-semibold text-slate-800">Differential Diagnoses</h3>
        </div>
        {isExpanded ? (
          <ChevronUp className="h-5 w-5 text-slate-500" />
        ) : (
          <ChevronDown className="h-5 w-5 text-slate-500" />
        )}
      </button>
      
      {isExpanded && (
        <div className="px-4 pb-4 space-y-4">
          <p className="text-sm text-slate-600 italic">
            Based on the presented symptoms, consider these differential diagnoses:
          </p>
          {differentials.map((category, index) => (
            <div key={index} className="bg-white rounded-lg border border-slate-200 p-4">
              <div className="flex items-start gap-2 mb-2">
                <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200 shrink-0">
                  {category.category}
                </Badge>
              </div>
              <p className="text-sm text-slate-600 mb-3">{category.description}</p>
              <div className="flex flex-wrap gap-2">
                {category.diagnoses.map((diagnosis, diagIndex) => {
                  const isCorrect = diagnosis.toLowerCase() === targetDiagnosis.toLowerCase();
                  return (
                    <Badge
                      key={diagIndex}
                      variant={isCorrect ? "default" : "secondary"}
                      className={cn(
                        "text-xs",
                        isCorrect
                          ? "bg-green-600 hover:bg-green-700 text-white"
                          : "bg-slate-100 text-slate-600"
                      )}
                    >
                      {diagnosis}
                      {isCorrect && " ✓"}
                    </Badge>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Clinical Reasoning Section Component
function ExplanationSection({ explanation }: { explanation: string }) {
  const [isExpanded, setIsExpanded] = React.useState(true);

  if (!explanation) return null;

  return (
    <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-lg border border-blue-200 overflow-hidden">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between p-4 hover:bg-blue-50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-blue-600" />
          <h3 className="font-semibold text-slate-800">Clinical Reasoning</h3>
        </div>
        {isExpanded ? (
          <ChevronUp className="h-5 w-5 text-slate-500" />
        ) : (
          <ChevronDown className="h-5 w-5 text-slate-500" />
        )}
      </button>
      
      {isExpanded && (
        <div className="px-4 pb-4">
          <div className="bg-white rounded-lg border border-blue-100 p-4">
            <MarkdownRenderer content={explanation} />
          </div>
        </div>
      )}
    </div>
  );
}

export default function DiagnosisGame() {
  const [state, dispatch] = useReducer(gameReducer, initialState);
  const [isShaking, setIsShaking] = React.useState(false);
  const [incorrectFeedback, setIncorrectFeedback] = React.useState<string | null>(null);

  // Check if input matches a valid diagnosis (case-insensitive)
  const isValidDiagnosis = React.useMemo(() => {
    const lowerValue = state.userInput.toLowerCase().trim();
    return ALL_DIAGNOSES.some((d) => d.toLowerCase() === lowerValue);
  }, [state.userInput]);

  // Start a new game
  const startGame = useCallback(async () => {
    dispatch({ type: 'START_GAME' });

    // Select a random diagnosis from the selected system
    const diagnoses = state.selectedSystem === 'Random'
      ? ALL_DIAGNOSES
      : DIAGNOSES_BY_SYSTEM[state.selectedSystem as keyof typeof DIAGNOSES_BY_SYSTEM];
    
    const randomIndex = Math.floor(Math.random() * diagnoses.length);
    const targetDiagnosis = diagnoses[randomIndex];

    try {
      const response = await fetch('/api/generate-case', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ targetDiagnosis }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to generate case');
      }

      const gameCase: GameCase = await response.json();
      dispatch({ type: 'SET_CASE', payload: gameCase });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'An unexpected error occurred';
      dispatch({ type: 'SET_ERROR', payload: errorMessage });
    }
  }, [state.selectedSystem]);

  // Retry after error
  const retryGame = useCallback(() => {
    dispatch({ type: 'RESET_GAME' });
    startGame();
  }, [startGame]);

  // Handle guess submission
  const handleSubmit = useCallback(() => {
    if (!isValidDiagnosis || !state.currentCase) return;

    const userGuess = state.userInput.toLowerCase().trim();
    const correctAnswer = state.currentCase.targetDiagnosis.toLowerCase().trim();

    if (userGuess === correctAnswer) {
      dispatch({ type: 'CORRECT_GUESS' });
      setIncorrectFeedback(null);
    } else {
      // Incorrect guess
      setIsShaking(true);

      if (state.revealedHints >= 5) {
        // Game over - no more hints
        dispatch({ type: 'GAME_OVER' });
        setIncorrectFeedback(null);
      } else {
        setIncorrectFeedback('Incorrect diagnosis. A new hint has been revealed!');
        setTimeout(() => {
          setIsShaking(false);
        }, 500);
        dispatch({ type: 'REVEAL_HINT' });
      }
    }
  }, [isValidDiagnosis, state.currentCase, state.userInput, state.revealedHints]);

  // Reset to idle state
  const resetGame = useCallback(() => {
    dispatch({ type: 'RESET_GAME' });
    setIncorrectFeedback(null);
  }, []);

  // Render system selection
  const renderSystemSelection = () => (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
      {/* Random Option */}
      <button
        onClick={() => dispatch({ type: 'SET_SYSTEM', payload: 'Random' })}
        className={cn(
          'relative p-4 rounded-lg border-2 transition-all duration-200 text-left',
          state.selectedSystem === 'Random'
            ? 'border-blue-600 bg-blue-50 ring-2 ring-blue-200'
            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
        )}
      >
        <div className="flex items-center gap-3">
          <div className="p-2 bg-gradient-to-br from-purple-500 to-pink-500 rounded-lg">
            <Shuffle className="h-5 w-5 text-white" />
          </div>
          <div>
            <p className="font-semibold text-slate-800">Random</p>
            <p className="text-xs text-slate-500">All systems</p>
          </div>
        </div>
        {state.selectedSystem === 'Random' && (
          <div className="absolute top-2 right-2">
            <CheckCircle2 className="h-5 w-5 text-blue-600" />
          </div>
        )}
      </button>

      {/* System Options */}
      {(Object.keys(SYSTEM_INFO) as Array<keyof typeof SYSTEM_INFO>).map((system) => {
        const info = SYSTEM_INFO[system];
        return (
          <button
            key={system}
            onClick={() => dispatch({ type: 'SET_SYSTEM', payload: system })}
            className={cn(
              'relative p-4 rounded-lg border-2 transition-all duration-200 text-left',
              state.selectedSystem === system
                ? 'border-blue-600 bg-blue-50 ring-2 ring-blue-200'
                : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
            )}
          >
            <div className="flex items-center gap-3">
              <div className={cn('p-2 rounded-lg', info.color)}>
                <HeartPulse className="h-5 w-5 text-white" />
              </div>
              <div>
                <p className="font-semibold text-slate-800">{info.name}</p>
                <p className="text-xs text-slate-500">50 cases</p>
              </div>
            </div>
            {state.selectedSystem === system && (
              <div className="absolute top-2 right-2">
                <CheckCircle2 className="h-5 w-5 text-blue-600" />
              </div>
            )}
          </button>
        );
      })}
    </div>
  );

  // Render idle state
  const renderIdleState = () => (
    <Card className="w-full max-w-3xl mx-auto bg-white shadow-lg border-slate-200">
      <CardHeader className="text-center pb-4">
        <div className="flex justify-center mb-4">
          <div className="p-4 bg-blue-600 rounded-full">
            <Stethoscope className="h-12 w-12 text-white" />
          </div>
        </div>
        <CardTitle className="text-3xl font-bold text-slate-800">
          Clinical Diagnosis Challenge
        </CardTitle>
        <CardDescription className="text-lg text-slate-600">
          Test your diagnostic skills! Guess the correct diagnosis from clinical hints.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* System Selection */}
        <div className="space-y-3">
          <h3 className="font-semibold text-slate-700">Select a Medical System:</h3>
          {renderSystemSelection()}
        </div>

        <div className="bg-slate-50 p-4 rounded-lg">
          <h3 className="font-semibold text-slate-700 mb-2">How to Play:</h3>
          <ul className="text-sm text-slate-600 space-y-2">
            <li className="flex items-start gap-2">
              <span className="font-medium text-blue-600">1.</span>
              Select a medical system or play random
            </li>
            <li className="flex items-start gap-2">
              <span className="font-medium text-blue-600">2.</span>
              Click &quot;Start Game&quot; to receive a patient case
            </li>
            <li className="flex items-start gap-2">
              <span className="font-medium text-blue-600">3.</span>
              Read the chief complaint and request hints if needed
            </li>
            <li className="flex items-start gap-2">
              <span className="font-medium text-blue-600">4.</span>
              Type your diagnosis and submit your answer
            </li>
            <li className="flex items-start gap-2">
              <span className="font-medium text-blue-600">5.</span>
              Wrong answers reveal more hints - you have 5 total!
            </li>
          </ul>
        </div>
        <Button
          onClick={startGame}
          size="lg"
          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold"
        >
          <Play className="mr-2 h-5 w-5" />
          Start Game
        </Button>
      </CardContent>
    </Card>
  );

  // Render loading state
  const renderLoadingState = () => (
    <Card className="w-full max-w-3xl mx-auto bg-white shadow-lg border-slate-200">
      <CardHeader>
        <Skeleton className="h-8 w-3/4 mx-auto" />
        <Skeleton className="h-4 w-1/2 mx-auto mt-2" />
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-center py-8">
          <div className="flex flex-col items-center gap-4">
            <div className="animate-spin rounded-full h-12 w-12 border-4 border-slate-200 border-t-blue-600" />
            <p className="text-slate-600 font-medium">Generating clinical case...</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );

  // Render error state
  const renderErrorState = () => (
    <Card className="w-full max-w-3xl mx-auto bg-white shadow-lg border-slate-200">
      <CardContent className="pt-6">
        <Alert variant="destructive" className="bg-red-50 border-red-200">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
        <div className="mt-6 flex gap-3 justify-center">
          <Button
            onClick={retryGame}
            variant="default"
            className="bg-blue-600 hover:bg-blue-700"
          >
            <RefreshCcw className="mr-2 h-4 w-4" />
            Retry
          </Button>
          <Button onClick={resetGame} variant="outline">
            Back to Start
          </Button>
        </div>
      </CardContent>
    </Card>
  );

  // Render playing state
  const renderPlayingState = () => {
    if (!state.currentCase) return null;

    const hintsUsed = state.revealedHints;
    const hintsRemaining = 5 - hintsUsed;
    const allHintsRevealed = hintsUsed >= 5;

    return (
      <Card className="w-full max-w-3xl mx-auto bg-white shadow-lg border-slate-200">
        <CardHeader className="border-b border-slate-100">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <CardTitle className="text-xl font-bold text-slate-800">
              Patient Case
            </CardTitle>
            <div className="flex items-center gap-2">
              {state.selectedSystem !== 'Random' && (
                <Badge variant="outline" className="text-sm font-medium">
                  {state.selectedSystem}
                </Badge>
              )}
              <Badge 
                variant={allHintsRevealed ? "destructive" : "outline"} 
                className="text-sm font-medium"
              >
                Hints: {hintsUsed}/5 used
              </Badge>
            </div>
          </div>
          <Progress value={(hintsUsed / 5) * 100} className="mt-2 h-2" />
        </CardHeader>
        <CardContent className="pt-6">
          <div className="space-y-6">
            {/* Chief Complaint */}
            <div className="bg-blue-50 border border-blue-100 rounded-lg p-4">
              <h3 className="text-sm font-semibold text-blue-700 mb-2 flex items-center gap-2">
                <HeartPulse className="h-4 w-4" />
                Chief Complaint
              </h3>
              <p className="text-slate-700">{state.currentCase.chiefComplaint}</p>
            </div>

            {/* Revealed Hints - Fixed scrollable area */}
            {hintsUsed > 0 && (
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                  <Lightbulb className="h-4 w-4 text-amber-500" />
                  Clinical Hints
                </h3>
                <div className="max-h-64 overflow-y-auto pr-2 space-y-2">
                  {state.currentCase.hints.slice(0, hintsUsed).map((hint, index) => (
                    <div
                      key={index}
                      className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100"
                    >
                      <Badge variant="secondary" className="mt-0.5 shrink-0">
                        {index + 1}
                      </Badge>
                      <p className="text-sm text-slate-600">{hint}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Incorrect Feedback */}
            {incorrectFeedback && (
              <Alert className="bg-amber-50 border-amber-200">
                <XCircle className="h-4 w-4 text-amber-600" />
                <AlertDescription className="text-amber-700">
                  {incorrectFeedback}
                </AlertDescription>
              </Alert>
            )}

            {/* Warning when all hints are used */}
            {allHintsRevealed && (
              <Alert className="bg-red-50 border-red-200">
                <AlertCircle className="h-4 w-4 text-red-600" />
                <AlertDescription className="text-red-700 font-medium">
                  All hints revealed! This is your final chance to diagnose correctly.
                </AlertDescription>
              </Alert>
            )}

            {/* Input Section - Always visible */}
            <div className="space-y-4 pt-2 border-t border-slate-100">
              <Autocomplete
                value={state.userInput}
                onChange={(value) => dispatch({ type: 'SET_USER_INPUT', payload: value })}
                onSubmit={handleSubmit}
                disabled={false}
                isShaking={isShaking}
                placeholder="Type your diagnosis..."
              />

              <div className="flex gap-3 flex-wrap">
                <Button
                  onClick={handleSubmit}
                  disabled={!isValidDiagnosis}
                  className="flex-1 min-w-[140px] bg-blue-600 hover:bg-blue-700"
                >
                  Submit Diagnosis
                </Button>
                {!allHintsRevealed && (
                  <Button
                    onClick={() => dispatch({ type: 'REVEAL_HINT' })}
                    variant="outline"
                    className="flex-1 min-w-[140px]"
                  >
                    <Lightbulb className="mr-2 h-4 w-4" />
                    Get Hint ({hintsRemaining} left)
                  </Button>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  // Render success state
  const renderSuccessState = () => {
    if (!state.currentCase) return null;

    return (
      <div className="w-full max-w-3xl mx-auto space-y-6">
        <Card className="bg-white shadow-lg border-slate-200">
          <CardContent className="pt-8 pb-6">
            <div className="text-center space-y-4">
              <div className="flex justify-center">
                <div className="p-4 bg-green-100 rounded-full">
                  <CheckCircle2 className="h-16 w-16 text-green-600" />
                </div>
              </div>
              <div>
                <h2 className="text-2xl font-bold text-slate-800 mb-2">
                  Correct Diagnosis!
                </h2>
                <p className="text-lg text-slate-600">
                  The diagnosis was:
                </p>
                <p className="text-xl font-semibold text-green-600 mt-1">
                  {state.currentCase.targetDiagnosis}
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 text-slate-600">
                <Trophy className="h-5 w-5 text-amber-500" />
                <span>Hints used: {state.revealedHints}/5</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Differential Diagnoses Section */}
        {state.currentCase.differentials && (
          <DifferentialSection 
            differentials={state.currentCase.differentials} 
            targetDiagnosis={state.currentCase.targetDiagnosis} 
          />
        )}

        {/* Clinical Reasoning Section */}
        {state.currentCase.explanation && (
          <ExplanationSection explanation={state.currentCase.explanation} />
        )}

        {/* All Hints Summary */}
        <Card className="bg-white shadow-lg border-slate-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-semibold text-slate-800 flex items-center gap-2">
              <Lightbulb className="h-5 w-5 text-amber-500" />
              Case Hints Summary
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {state.currentCase.hints.map((hint, index) => (
                <div key={index} className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg">
                  <Badge variant="secondary" className="mt-0.5 shrink-0">
                    {index + 1}
                  </Badge>
                  <p className="text-sm text-slate-600">{hint}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-center">
          <Button
            onClick={resetGame}
            size="lg"
            className="bg-blue-600 hover:bg-blue-700"
          >
            <RefreshCcw className="mr-2 h-4 w-4" />
            Play Again
          </Button>
        </div>
      </div>
    );
  };

  // Render game over state
  const renderGameOverState = () => {
    if (!state.currentCase) return null;

    return (
      <div className="w-full max-w-3xl mx-auto space-y-6">
        <Card className="bg-white shadow-lg border-slate-200">
          <CardContent className="pt-8 pb-6">
            <div className="text-center space-y-4">
              <div className="flex justify-center">
                <div className="p-4 bg-red-100 rounded-full">
                  <XCircle className="h-16 w-16 text-red-600" />
                </div>
              </div>
              <div>
                <h2 className="text-2xl font-bold text-slate-800 mb-2">
                  Game Over
                </h2>
                <p className="text-lg text-slate-600">
                  The correct diagnosis was:
                </p>
                <p className="text-xl font-semibold text-blue-600 mt-1">
                  {state.currentCase.targetDiagnosis}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Differential Diagnoses Section */}
        {state.currentCase.differentials && (
          <DifferentialSection 
            differentials={state.currentCase.differentials} 
            targetDiagnosis={state.currentCase.targetDiagnosis} 
          />
        )}

        {/* Clinical Reasoning Section */}
        {state.currentCase.explanation && (
          <ExplanationSection explanation={state.currentCase.explanation} />
        )}

        {/* All Hints Summary */}
        <Card className="bg-white shadow-lg border-slate-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-semibold text-slate-800 flex items-center gap-2">
              <Lightbulb className="h-5 w-5 text-amber-500" />
              Case Hints Summary
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {state.currentCase.hints.map((hint, index) => (
                <div key={index} className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg">
                  <Badge variant="secondary" className="mt-0.5 shrink-0">
                    {index + 1}
                  </Badge>
                  <p className="text-sm text-slate-600">{hint}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-center">
          <Button
            onClick={resetGame}
            size="lg"
            className="bg-blue-600 hover:bg-blue-700"
          >
            <RefreshCcw className="mr-2 h-4 w-4" />
            Try Again
          </Button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-600 rounded-lg">
                <Stethoscope className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-800">
                  Clinical Diagnosis Game
                </h1>
                <p className="text-sm text-slate-500">
                  Medical Education Tool • 400 Cases
                </p>
              </div>
            </div>
            {state.status !== 'IDLE' && (
              <Badge
                variant="outline"
                className={cn(
                  'text-sm',
                  state.status === 'PLAYING'
                    ? 'bg-blue-50 text-blue-700 border-blue-200'
                    : state.status === 'SUCCESS'
                    ? 'bg-green-50 text-green-700 border-green-200'
                    : state.status === 'GAME_OVER'
                    ? 'bg-red-50 text-red-700 border-red-200'
                    : 'bg-slate-50 text-slate-700'
                )}
              >
                {state.status === 'LOADING'
                  ? 'Loading...'
                  : state.status === 'PLAYING'
                  ? 'In Progress'
                  : state.status === 'SUCCESS'
                  ? 'Completed'
                  : state.status === 'GAME_OVER'
                  ? 'Game Over'
                  : state.status}
              </Badge>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 py-8">
        {state.status === 'IDLE' && renderIdleState()}
        {state.status === 'LOADING' && renderLoadingState()}
        {state.status === 'ERROR' && renderErrorState()}
        {state.status === 'PLAYING' && renderPlayingState()}
        {state.status === 'SUCCESS' && renderSuccessState()}
        {state.status === 'GAME_OVER' && renderGameOverState()}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 mt-auto">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between text-sm text-slate-500">
            <p>Clinical Diagnosis Challenge - Medical Education Tool</p>
            <p>{ALL_DIAGNOSES.length} diagnoses across 8 systems</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
