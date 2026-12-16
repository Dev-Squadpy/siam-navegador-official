package org.devsquadpy.siam;

import android.animation.LayoutTransition;
import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import java.util.Locale;

final class ActivityDock extends LinearLayout {
    private final Button status;
    private final long deadline;
    private final Runnable refresh = this::refreshStatus;
    private boolean foreground;
    private int progress = 100;

    ActivityDock(Context context, int background, int ink, long focusDeadline, boolean animate,
                 Runnable ask, Runnable home, Runnable tabs, Runnable focus, Runnable reload) {
        super(context);
        long now = System.currentTimeMillis();
        deadline = focusDeadline > now && focusDeadline - now <= 86400000L ? focusDeadline : 0;
        setOrientation(VERTICAL);
        setPadding(dp(5), 0, dp(5), 0);
        GradientDrawable surface = new GradientDrawable();
        surface.setColor(background);
        surface.setStroke(dp(1), (ink & 0x00ffffff) | 0x54000000);
        surface.setCornerRadius(dp(22));
        setBackground(surface);

        LinearLayout bar = new LinearLayout(context);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout actions = new LinearLayout(context);
        actions.setGravity(Gravity.CENTER);
        actions.setVisibility(GONE);

        status = button("Actividad", ink, () -> {
            boolean expanded = actions.getVisibility() != VISIBLE;
            actions.setVisibility(expanded ? VISIBLE : GONE);
            if (Build.VERSION.SDK_INT >= 30)
                statusState(expanded);
        });
        addAction(bar, status, 2);
        Button ai = button("IA", ink, ask);
        ai.setContentDescription("Pedir ayuda a la IA");
        bar.addView(ai, new LayoutParams(dp(52), dp(44)));
        addView(bar, new LayoutParams(dp(270), LayoutParams.WRAP_CONTENT));
        addAction(actions, button("Inicio", ink, home), 1);
        addAction(actions, button("Pestañas", ink, tabs), 1);
        addAction(actions, button("Enfoque", ink, focus), 1);
        addAction(actions, button("Recargar", ink, reload), 1);
        addView(actions, new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT));
        if (animate && ValueAnimator.areAnimatorsEnabled()) {
            LayoutTransition transition = new LayoutTransition();
            transition.setDuration(210);
            setLayoutTransition(transition);
        }
    }

    private void statusState(boolean expanded) {
        if (Build.VERSION.SDK_INT >= 30)
            status.setStateDescription(expanded ? "Acciones abiertas" : "Acciones cerradas");
    }

    private Button button(String text, int ink, Runnable callback) {
        Button button = new Button(getContext());
        button.setText(text);
        button.setTextColor(ink);
        button.setTextSize(12);
        button.setAllCaps(false);
        button.setSingleLine(true);
        button.setMinimumWidth(0);
        button.setMinWidth(0);
        button.setPadding(dp(2), 0, dp(2), 0);
        android.util.TypedValue feedback = new android.util.TypedValue();
        if (getContext().getTheme().resolveAttribute(android.R.attr.selectableItemBackground, feedback, true))
            button.setBackgroundResource(feedback.resourceId);
        button.setOnClickListener(view -> callback.run());
        return button;
    }

    private void addAction(LinearLayout row, Button item, int weight) {
        row.addView(item, new LayoutParams(0, dp(44), weight));
    }

    void setPageProgress(int value) {
        progress = value;
        refreshStatus();
    }

    void setForeground(boolean shown) {
        foreground = shown;
        refreshStatus();
    }

    private void refreshStatus() {
        removeCallbacks(refresh);
        long remaining = Math.max(0, deadline - System.currentTimeMillis());
        if (remaining > 0) {
            long seconds = (remaining + 999) / 1000;
            status.setText(String.format(Locale.ROOT, "Enfoque %d:%02d", seconds / 60, seconds % 60));
        } else {
            status.setText(progress < 100 ? "Cargando " + progress + "%" : "Actividad");
        }
        if (foreground && remaining > 0) postDelayed(refresh, Math.min(remaining, 1000));
    }

    @Override protected void onDetachedFromWindow() {
        removeCallbacks(refresh);
        super.onDetachedFromWindow();
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}

