-- The 2025 form design is not in the data, so variant A is described as an assumed typical long form.
update seed_experiments set hypothesis = replace(hypothesis, 'versus the old 9-field form', 'versus a typical long form (assumed; the 2025 form design is not in the data)'), metric_label = 'Completion lift, short vs long form (pts)' where id='X6';
update experiments set hypothesis = replace(hypothesis, 'versus the old 9-field form', 'versus a typical long form (assumed; the 2025 form design is not in the data)'), metric_label = 'Completion lift, short vs long form (pts)' where id='X6';
