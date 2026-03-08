package com.gamehub.dto;

import lombok.Data;
import lombok.AllArgsConstructor;
import lombok.NoArgsConstructor;

// User DTO (without password)
@Data
@NoArgsConstructor
@AllArgsConstructor
public class UserDTO {
    private String id;
    private String username;
    private String email;
    private Integer gamesPlayed;
    private Integer highScore;
    private Integer achievements;
    private String role;
}
