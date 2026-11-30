# Customer Feedback Analyzer

## Project Overview

The Customer Feedback Analyzer is a web-based application designed to help small businesses identify meaningful patterns in customer reviews and feedback.

The application was developed through AI-assisted development using Lovable, combining sentiment analysis, natural language processing (NLP), interactive data visualizations, and exploratory text analysis.

**Live Application:** [Customer Feedback Analyzer app link](https://pixel-perfect-replay-43773.lovable.app)

## Problem Statement

Customer feedback provides businesses with valuable information about customer satisfaction, product quality, and service performance. However, manually reviewing large volumes of unstructured feedback can be time-consuming and inefficient, particularly for small businesses with limited analytical resources.

This project seeks to provide an accessible solution that enables businesses to identify recurring themes, understand customer sentiment, and recognize potential areas for improvement without requiring programming or data analytics expertise.

## Data

The application accepts customer feedback datasets in CSV format, allowing users to analyze their own customer reviews.

For demonstration and evaluation purposes, the following dataset was used:

- **Data Source:** ![Coded-in Sample Data](/src/lib/sample-data.ts)
- **Dataset:** Harbor Street Cafe Reviews (fictitious data)
- **Number of Records:** 44 sample records
- **Data Description:** A small dataset built into the application to test the app's functionality and features.

All analysis is performed locally within the user's browser without requiring customer feedback to be submitted to an external analytical service.

## Analytical Methodology

The application incorporates several analytical and text-processing techniques:

- **Sentiment Analysis:** Uses VADER, a lexicon-based sentiment analysis model, to classify customer feedback.
- **Text Preprocessing:** Corrects spelling errors in the analytical copy of reviews while preserving the original text.
- **Topic Extraction:** Identifies frequently occurring terms and recurring themes across customer reviews.
- **Expression Analysis:** Identifies recurring expressions associated with positive and negative feedback.
- **Interactive Filtering:** Allows users to explore individual reviews based on sentiment, topics, expressions, and search terms.

## Model Outputs and Data Visualization

### Sentiment Dashboard

Provides an overview of customer sentiment through summary statistics and interactive visualizations.

![Sample Dashboard](screenshots/Dashboard%20Browser%20Screenshot.png)

### Feedback Patterns

Identifies frequently discussed topics and recurring positive and negative expressions, allowing businesses to recognize common sources of satisfaction and dissatisfaction.

![Sample Patterns](screenshots/Patterns%20Browser%20Screenshot.png)

### Review Explorer

Allows users to examine individual reviews and investigate the underlying feedback associated with identified patterns.

[!Sample Review Explorer](screenshots/Reviews%20Browser%20Screenshot.png)

## Data Insights

Analysis of the demonstration cafe dataset revealed the following findings from the 44 reviews:

- 68.2% were Positive, 22.7% were negative and 9.1% were neutral/unclear
- Most discussed topics were Staff & Service, Pricing & Value and Quality
- Most positive expressions emphasized staff interactions and most negative expressions emphasized building conditions.

## Limitations

- Lexicon-based sentiment analysis may struggle to accurately interpret sarcasm, implicit dissatisfaction, and context-dependent expressions.
- Reviews containing mixed sentiments may not be fully represented by a single sentiment classification.
- Frequently occurring terms do not necessarily represent meaningful business topics.
- Spelling correction may occasionally misinterpret specialized terminology or brand names.
- Processing performance depends on dataset size and the user's computing resources.

These limitations highlight the importance of interpreting automated analytical results alongside the original customer feedback.

## Conclusion

The application successfully addresses the primary objective of providing an accessible and interactive aid to customer feedback analysis, though it cannot provide a comprehensive breakdown on its own.

By combining sentiment classification, pattern identification, data visualization, and review exploration, the application reduces the effort required to examine large volumes of customer feedback.

Although automated sentiment analysis has inherent limitations, the application provides a practical starting point for identifying customer concerns, recognizing business strengths, and supporting data-informed decision-making.

## Technologies Used

- Lovable — AI-assisted application development
- React and TypeScript
- VADER — Sentiment analysis
- nspell — Spelling correction
- GitHub — Version control and source code management
