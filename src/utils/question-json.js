'use strict';

function choiceToJson(choice) {
  return {
    choice_id: choice.choice_id,
    choice_text: choice.choice_text,
    is_correct: choice.is_correct,
    position: choice.position,
  };
}

function questionToJson(question) {
  const json = {
    question_id: question.question_id,
    set_id: question.set_id,
    question_text: question.question_text,
    tier: question.tier,
    position: question.position,
  };
  if (Array.isArray(question.choices)) {
    json.choices = question.choices.map(choiceToJson);
  }
  return json;
}

function questionSetToJson(questionSet) {
  const json = {
    id: questionSet.set_id,
    title: questionSet.title,
    subject: questionSet.subject,
    is_public: questionSet.is_public,
    host_id: questionSet.host_id,
    cover_url: questionSet.cover_url,
    created_at: questionSet.created_at,
  };
  if (Array.isArray(questionSet.questions)) {
    json.questions = questionSet.questions.map(questionToJson);
  }
  return json;
}

module.exports = { questionToJson, questionSetToJson };
