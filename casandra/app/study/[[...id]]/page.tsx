"use client";

import { useParams } from "next/navigation";
import {
  ParticipantIntroSlide,
  ParticipantTaskSlide,
  PreviewHeader,
  AvailabilitySlide,
  CompletedSlide,
  PreviewNavigation,
  LoadingState,
  NoStudyState,
  AccessDeniedState,
  StudyNotFoundState,
} from "@/app/preview/study/[[...id]]/components";
import { usePublishedStudy } from "./hooks";

export default function PublishedStudyPage() {
  const params = useParams();
  const slugArray = params.id as string[] | undefined;
  const studyId = slugArray?.[0] || "";

  const {
    study,
    tasks,
    accessDenied,
    accessMessage,
    isLoading,
    authLoading,
    user,
    currentStep,
    currentTaskIndex,
    hasConsented,
    responses,
    validationErrors,
    isSubmitting,
    interviewInterested,
    interviewAvailability,
    hasAvailabilityStep,
    totalSteps,
    currentStepNumber,
    progress,
    isLastStepBeforeSubmit,
    slidesRef,
    emblaRef,
    setHasConsented,
    setInterviewInterested,
    setInterviewAvailability,
    handleStart,
    handleNext,
    handleBack,
    updateResponse,
    getResponseValue,
    getRewardText,
  } = usePublishedStudy({ studyId });

  if (!studyId) {
    return <NoStudyState />;
  }

  if (isLoading || authLoading) {
    return <LoadingState />;
  }

  if (accessDenied) {
    return <AccessDeniedState message={accessMessage} user={user} />;
  }

  if (!study) {
    return <StudyNotFoundState />;
  }

  return (
    <div className="h-screen w-screen bg-neutral-700 flex flex-col overflow-hidden">
      <PreviewHeader
        study={study}
        currentStepNumber={currentStepNumber}
        totalSteps={totalSteps}
        progress={progress}
      />

      {/* Carousel Content */}
      <div className="flex-1 overflow-hidden" ref={emblaRef}>
        <div className="flex h-full w-full">
          {/* Intro Slide */}
          <div
            ref={(el) => { if (el) slidesRef.current[0] = el; }}
            className="flex-[0_0_100%] min-w-0"
          >
            <ParticipantIntroSlide
              study={study}
              totalTasks={tasks.length}
              hasConsented={hasConsented}
              onConsentChange={setHasConsented}
              onStart={handleStart}
            />
          </div>

          {/* Task Slides */}
          {tasks.map((task, index) => (
            <div
              key={task.id}
              ref={(el) => { if (el) slidesRef.current[index + 1] = el; }}
              className="flex-[0_0_100%] min-w-0"
            >
              <div className="h-full">
                <ParticipantTaskSlide
                  task={task}
                  responses={responses[task.id] || []}
                  validationErrors={currentTaskIndex === index ? validationErrors : {}}
                  onUpdateResponse={(questionId, value) => updateResponse(task.id, questionId, value)}
                  getResponseValue={(questionId) => getResponseValue(task.id, questionId)}
                />
              </div>
            </div>
          ))}

          {/* Availability Slide */}
          {hasAvailabilityStep && (
            <div
              ref={(el) => { if (el) slidesRef.current[tasks.length + 1] = el; }}
              className="flex-[0_0_100%] min-w-0"
            >
              <div className="h-full">
                <AvailabilitySlide
                  interviewInterested={interviewInterested}
                  interviewAvailability={interviewAvailability}
                  onInterestChange={setInterviewInterested}
                  onAvailabilityChange={setInterviewAvailability}
                />
              </div>
            </div>
          )}

          {/* Completed Slide */}
          <div
            ref={(el) => { if (el) slidesRef.current[tasks.length + (hasAvailabilityStep ? 2 : 1)] = el; }}
            className="flex-[0_0_100%] min-w-0"
          >
            <div className="h-full">
              <CompletedSlide study={study} rewardText={getRewardText()} />
            </div>
          </div>
        </div>
      </div>

      <PreviewNavigation
        currentStep={currentStep}
        currentTaskIndex={currentTaskIndex}
        totalTasks={tasks.length}
        isSubmitting={isSubmitting}
        isLastStepBeforeSubmit={isLastStepBeforeSubmit}
        interviewInterested={interviewInterested}
        onBack={handleBack}
        onNext={handleNext}
      />
    </div>
  );
}
