import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { TopNav, type AppView } from "./components/TopNav";
import { SourceConfigPanel } from "./components/SourceConfigPanel";
import { AssessmentPaperStage } from "./components/AssessmentPaperStage";
import { SavedLibraryView } from "./components/SavedLibraryView";
import { FormatGuideView } from "./components/FormatGuideView";
import { PWAInstallButton } from "./components/PWAInstallButton";
import { DownloadAppPopup } from "./components/DownloadAppPopup";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { LoginPage } from "./components/LoginPage";
import { useAuth } from "./contexts/AuthContext";
import {
  deleteAssessmentFromFirestore,
  sanitizeAssessmentId,
  saveAssessmentToFirestore,
  subscribeUserAssessments,
} from "./services/assessmentStore";
import { INITIAL_CONFIG, SAMPLE_LECTURE_NOTES } from "./data/presets";
import type {
  AssessmentConfig,
  GeneratedAssessment,
  UploadedSourceFile,
} from "./types/assessment";

const STORAGE_KEY = "exampress_saved_assessments_v1";

function loadLocalSavedPapers(): GeneratedAssessment[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const {
    user,
    profile,
    authReady,
    authBusy,
    authError,
    clearAuthError,
    signInWithGoogle,
    logout,
  } = useAuth();

  const [guestMode, setGuestMode] = useState(false);
  const [activeView, setActiveView] = useState<AppView>("workspace");
  const [files, setFiles] = useState<UploadedSourceFile[]>([]);
  const [pastedNotes, setPastedNotes] = useState("");
  const [config, setConfig] = useState<AssessmentConfig>(INITIAL_CONFIG);
  const [currentAssessment, setCurrentAssessment] =
    useState<GeneratedAssessment | null>(null);
  const [localSavedPapers, setLocalSavedPapers] = useState<
    GeneratedAssessment[]
  >(() => loadLocalSavedPapers());
  const [cloudSavedPapers, setCloudSavedPapers] = useState<
    GeneratedAssessment[]
  >([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const savedPapers = user ? cloudSavedPapers : localSavedPapers;

  useEffect(() => {
    if (!user) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(localSavedPapers));
      } catch {
        // Ignore storage quota issues gracefully
      }
    }
  }, [localSavedPapers, user]);

  useEffect(() => {
    if (user) {
      setGuestMode(false);
    }
  }, [user]);

  useEffect(() => {
    if (profile) {
      setConfig((prev) => ({
        ...prev,
        institutionName: profile.institutionName || prev.institutionName,
        departmentName: profile.departmentName || prev.departmentName,
      }));
    }
  }, [profile]);

  // Auth Readiness Gate: subscribe to Firestore assessments only after authReady && user
  useEffect(() => {
    if (!authReady || !user) {
      setCloudSavedPapers([]);
      return;
    }

    const unsubscribe = subscribeUserAssessments(
      user.uid,
      (papers) => {
        setCloudSavedPapers(papers);
      },
      (err) => {
        setErrorMessage(
          err instanceof Error
            ? `Unable to load saved assessments: ${err.message}`
            : "Unable to load saved assessments."
        );
      }
    );

    return () => unsubscribe();
  }, [authReady, user]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm font-medium text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin text-blue-700" />
          <span>Loading ExamPress...</span>
        </div>
      </div>
    );
  }

  if (!user && !guestMode) {
    return (
      <>
        <LoginPage
          onSignInWithGoogle={signInWithGoogle}
          onContinueOffline={() => {
            clearAuthError();
            setGuestMode(true);
          }}
          isBusy={authBusy}
          errorMessage={authError}
        />
        <DownloadAppPopup autoShow />
      </>
    );
  }

  const handleAddFiles = (newFiles: UploadedSourceFile[]) => {
    setFiles((prev) => [...prev, ...newFiles]);
    setErrorMessage(null);
  };

  const handleRemoveFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const runGeneration = async (
    overrideNotes?: string,
    overrideConfig?: AssessmentConfig
  ) => {
    setIsGenerating(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/generate-assessment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          files: files.map((f) => ({
            name: f.name,
            mimeType: f.mimeType,
            dataBase64: f.dataBase64,
          })),
          pastedNotes: overrideNotes ?? pastedNotes,
          config: overrideConfig ?? config,
        }),
      });

      const data = (await res.json()) as {
        assessment?: GeneratedAssessment;
        error?: string;
      };

      if (!res.ok || !data.assessment) {
        throw new Error(
          data.error || "Unable to generate assessment from the provided files."
        );
      }

      const normalized: GeneratedAssessment = {
        ...data.assessment,
        id: sanitizeAssessmentId(data.assessment.id),
      };

      setCurrentAssessment(normalized);
      if (activeView !== "workspace" && activeView !== "paper") {
        setActiveView("workspace");
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to generate assessment."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleLoadSampleAndGenerate = () => {
    const nextConfig: AssessmentConfig = {
      ...config,
      courseCode: "CSC 312",
      courseTitle: "Database Management Systems",
    };
    setPastedNotes(SAMPLE_LECTURE_NOTES);
    setConfig(nextConfig);
    void runGeneration(SAMPLE_LECTURE_NOTES, nextConfig);
  };

  const handleSaveCurrentPaper = async () => {
    if (!currentAssessment) return;
    if (user) {
      try {
        const saved = await saveAssessmentToFirestore(
          user.uid,
          currentAssessment
        );
        setCurrentAssessment(saved);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Failed to save paper to cloud."
        );
      }
      return;
    }

    setLocalSavedPapers((prev) => {
      const exists = prev.some((p) => p.id === currentAssessment.id);
      if (exists) {
        return prev.map((p) =>
          p.id === currentAssessment.id ? currentAssessment : p
        );
      }
      return [currentAssessment, ...prev];
    });
  };

  const handleUpdateAssessment = (next: GeneratedAssessment) => {
    setCurrentAssessment(next);
    const alreadySaved = savedPapers.some((p) => p.id === next.id);
    if (user && alreadySaved) {
      void saveAssessmentToFirestore(user.uid, next).catch((err) => {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Failed to sync assessment updates."
        );
      });
    } else if (!user) {
      setLocalSavedPapers((prev) =>
        prev.map((p) => (p.id === next.id ? next : p))
      );
    }
  };

  const handleDeletePaper = async (id: string) => {
    if (user) {
      try {
        await deleteAssessmentFromFirestore(id);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Failed to delete paper."
        );
      }
    } else {
      setLocalSavedPapers((prev) => prev.filter((p) => p.id !== id));
    }

    if (currentAssessment?.id === id) {
      setCurrentAssessment(null);
    }
  };

  const handleNewAssessment = () => {
    setCurrentAssessment(null);
    setFiles([]);
    setPastedNotes("");
    setErrorMessage(null);
    setActiveView("workspace");
  };

  const handleSignOut = async () => {
    await logout();
    setGuestMode(false);
    setCurrentAssessment(null);
    setActiveView("workspace");
  };

  const handleOpenLogin = () => {
    clearAuthError();
    setGuestMode(false);
  };

  const isCurrentSaved = Boolean(
    currentAssessment && savedPapers.some((p) => p.id === currentAssessment.id)
  );

  return (
    <div className="relative isolate min-h-screen text-slate-900">
      <div
        aria-hidden="true"
        className="no-print fixed inset-0 -z-10 overflow-hidden pointer-events-none bg-slate-50"
      >
        <img
          src="/src/assets/images/harvard_exam_hall_1797417559399.jpg"
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center opacity-20"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-50/65 via-slate-50/80 to-slate-50/92" />
      </div>

      <TopNav
        activeView={activeView}
        onNavigate={setActiveView}
        onNewAssessment={handleNewAssessment}
        savedCount={savedPapers.length}
        hasActivePaper={Boolean(currentAssessment)}
        userDisplayName={
          user ? profile?.displayName || user.displayName || user.email : null
        }
        onSignOut={user ? () => void handleSignOut() : undefined}
        onOpenLogin={!user ? handleOpenLogin : undefined}
      />

      {activeView === "workspace" && (
        <main className="mx-auto max-w-[1440px] px-6 py-6 space-y-4">
          <div className="no-print flex justify-end empty:hidden">
            <PWAInstallButton compact />
          </div>
          <div className="flex flex-col lg:flex-row items-start gap-6">
            <SourceConfigPanel
              files={files}
              onAddFiles={handleAddFiles}
              onRemoveFile={handleRemoveFile}
              pastedNotes={pastedNotes}
              onPastedNotesChange={setPastedNotes}
              config={config}
              onConfigChange={setConfig}
              onGenerate={() => void runGeneration()}
              isGenerating={isGenerating}
              errorMessage={errorMessage}
            />

            <AssessmentPaperStage
              assessment={currentAssessment}
              config={config}
              isGenerating={isGenerating}
              isSaved={isCurrentSaved}
              onUpdateAssessment={handleUpdateAssessment}
              onSaveAssessment={() => void handleSaveCurrentPaper()}
              onLoadSampleAndGenerate={handleLoadSampleAndGenerate}
            />
          </div>
        </main>
      )}

      {activeView === "paper" && (
        <main className="mx-auto max-w-[960px] px-6 py-6">
          <AssessmentPaperStage
            assessment={currentAssessment}
            config={config}
            isGenerating={isGenerating}
            isSaved={isCurrentSaved}
            errorMessage={errorMessage}
            onUpdateAssessment={handleUpdateAssessment}
            onSaveAssessment={() => void handleSaveCurrentPaper()}
            onLoadSampleAndGenerate={handleLoadSampleAndGenerate}
          />
        </main>
      )}

      {activeView === "library" && (
        <SavedLibraryView
          savedPapers={savedPapers}
          isCloudSynced={Boolean(user)}
          onOpenPaper={(paper) => {
            setCurrentAssessment(paper);
            setActiveView("paper");
          }}
          onDeletePaper={(id) => void handleDeletePaper(id)}
          onGoToGenerator={() => setActiveView("workspace")}
        />
      )}

      {activeView === "guide" && (
        <FormatGuideView onGoToGenerator={() => setActiveView("workspace")} />
      )}

      <DownloadAppPopup autoShow />
      <OfflineIndicator />
    </div>
  );
}
